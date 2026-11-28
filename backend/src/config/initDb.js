const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const bcrypt = require('bcryptjs');
const { pool } = require('./database');

const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role VARCHAR(20) DEFAULT 'citizen' CHECK (role IN ('citizen','admin','superadmin')),
  fcm_token TEXT,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(100),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(20),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  category VARCHAR(100) NOT NULL CHECK (category IN ('pothole','road_damage','garbage','open_manhole','water_leakage','streetlight')),
  description TEXT,
  status VARCHAR(50) DEFAULT 'reported' CHECK (status IN ('reported','under_verification','assigned','in_progress','resolved','rejected')),
  risk_score INTEGER DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
  risk_category VARCHAR(20) DEFAULT 'low' CHECK (risk_category IN ('low','medium','high','critical')),
  risk_factors JSONB DEFAULT '[]',
  recommended_action TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  address TEXT,
  image_url TEXT,
  resolved_image_url TEXT,
  resolution_verified BOOLEAN DEFAULT false,
  resolution_score INTEGER,
  resolution_verdict TEXT,
  ai_detections JSONB DEFAULT '[]',
  ai_mode VARCHAR(50) DEFAULT 'demo',
  image_embedding TEXT,
  duplicate_of UUID REFERENCES reports(id) ON DELETE SET NULL,
  duplicate_probability FLOAT DEFAULT 0,
  assigned_department UUID REFERENCES departments(id) ON DELETE SET NULL,
  admin_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS report_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID REFERENCES reports(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  old_status VARCHAR(50),
  new_status VARCHAR(50),
  remark TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  body TEXT,
  type VARCHAR(50) DEFAULT 'general',
  related_report_id UUID REFERENCES reports(id) ON DELETE SET NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category);
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_location ON reports(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
`;

const ADMIN_ID = '00000000-0000-4000-8000-000000000001';

const DEPARTMENTS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'PWD (Road)',
    type: 'road',
    contact_email: 'pwd-roads@civiceye.in',
    contact_phone: '011-23490101',
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'Municipal Corporation',
    type: 'municipal',
    contact_email: 'mcd@civiceye.in',
    contact_phone: '011-23221010',
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    name: 'Water Board',
    type: 'water',
    contact_email: 'waterboard@civiceye.in',
    contact_phone: '011-23514444',
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    name: 'Electricity Board',
    type: 'electricity',
    contact_email: 'electricity@civiceye.in',
    contact_phone: '011-39999808',
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    name: 'Sanitation Dept',
    type: 'sanitation',
    contact_email: 'sanitation@civiceye.in',
    contact_phone: '011-23378900',
  },
];

const SAMPLE_REPORTS = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    category: 'open_manhole',
    description: 'Uncovered deep storm drain manhole near pedestrian crossing causing fall danger at night.',
    status: 'assigned',
    risk_score: 96,
    risk_category: 'critical',
    risk_factors: [
      { factor: 'Category severity', contribution: 88, reason: 'open_manhole has base risk of 88' },
      { factor: 'Danger keywords', contribution: 8, reason: 'Description mentions: fall, danger' },
    ],
    recommended_action: 'Immediate action required. Alert emergency services and dispatch repair team within 24 hours.',
    latitude: 28.6315,
    longitude: 77.2167,
    address: 'Outer Circle, Connaught Place, New Delhi 110001',
    ai_detections: [{ label: 'circular_ground_opening', confidence: 0.84, bbox: [148, 210, 295, 345], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[1].id,
    admin_remarks: 'Barricading crew dispatched from MCD Central Zone.',
    days_ago: 1,
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    category: 'pothole',
    description: 'Large crater pothole on main arterial lane near ITO traffic intersection causing severe two-wheeler skids and accident risk.',
    status: 'in_progress',
    risk_score: 89,
    risk_category: 'critical',
    risk_factors: [
      { factor: 'Category severity', contribution: 68, reason: 'pothole has base risk of 68' },
      { factor: 'Danger keywords', contribution: 16, reason: 'Description mentions: accident, severe' },
      { factor: 'AI detection confidence', contribution: 5, reason: 'High-confidence AI detection' },
    ],
    recommended_action: 'Immediate action required. Alert emergency services and dispatch repair team within 24 hours.',
    latitude: 28.6289,
    longitude: 77.2413,
    address: 'Vikas Marg, ITO Crossing, New Delhi 110002',
    ai_detections: [{ label: 'road_surface_anomaly', confidence: 0.86, bbox: [110, 195, 310, 330], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[0].id,
    admin_remarks: 'Hot-mix asphalt patch team assigned for night work.',
    days_ago: 2,
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    category: 'road_damage',
    description: 'Collapsed asphalt shoulder along bus lane outside Karol Bagh Metro Station.',
    status: 'under_verification',
    risk_score: 75,
    risk_category: 'high',
    risk_factors: [
      { factor: 'Category severity', contribution: 62, reason: 'road_damage has base risk of 62' },
      { factor: 'Danger keywords', contribution: 8, reason: 'Description mentions: collapse' },
      { factor: 'AI detection confidence', contribution: 5, reason: 'High-confidence AI detection' },
    ],
    recommended_action: 'Prioritize repair within 72 hours. Assign to relevant department immediately.',
    latitude: 28.6440,
    longitude: 77.1888,
    address: 'Pusa Road, Karol Bagh, New Delhi 110005',
    ai_detections: [{ label: 'road_surface_crack', confidence: 0.81, bbox: [60, 140, 480, 390], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[0].id,
    admin_remarks: 'Field engineer inspecting sub-base erosion.',
    days_ago: 4,
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    category: 'water_leakage',
    description: 'Burst municipal water pipeline flooding service lane near Lajpat Nagar Central Market.',
    status: 'reported',
    risk_score: 65,
    risk_category: 'high',
    risk_factors: [
      { factor: 'Category severity', contribution: 52, reason: 'water_leakage has base risk of 52' },
      { factor: 'Danger keywords', contribution: 8, reason: 'Description mentions: flood' },
      { factor: 'AI detection confidence', contribution: 5, reason: 'High-confidence AI detection' },
    ],
    recommended_action: 'Prioritize repair within 72 hours. Assign to relevant department immediately.',
    latitude: 28.5677,
    longitude: 77.2433,
    address: 'Veer Savarkar Marg, Lajpat Nagar II, New Delhi 110024',
    ai_detections: [{ label: 'water_on_surface', confidence: 0.82, bbox: [90, 110, 440, 410], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: null,
    admin_remarks: null,
    days_ago: 3,
  },
  {
    id: '22222222-2222-4222-8222-222222222205',
    category: 'streetlight',
    description: 'Four consecutive LED street lights non-functional on dark stretch near Saket District Centre.',
    status: 'assigned',
    risk_score: 56,
    risk_category: 'high',
    risk_factors: [
      { factor: 'Category severity', contribution: 48, reason: 'streetlight has base risk of 48' },
      { factor: 'Issue age', contribution: 8, reason: 'Issue unresolved for over 7 days' },
    ],
    recommended_action: 'Prioritize repair within 72 hours. Assign to relevant department immediately.',
    latitude: 28.5284,
    longitude: 77.2190,
    address: 'Press Enclave Marg, Saket, New Delhi 110017',
    ai_detections: [{ label: 'light_pole', confidence: 0.79, bbox: [195, 45, 275, 440], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[3].id,
    admin_remarks: 'Feeder pillar fault logged with electrical maintenance wing.',
    days_ago: 10,
  },
  {
    id: '22222222-2222-4222-8222-222222222206',
    category: 'garbage',
    description: 'Overflowing community dhalao bin spilling onto footpath near Chandni Chowk Metro Gate 2.',
    status: 'resolved',
    risk_score: 43,
    risk_category: 'medium',
    risk_factors: [
      { factor: 'Category severity', contribution: 38, reason: 'garbage has base risk of 38' },
      { factor: 'AI detection confidence', contribution: 5, reason: 'High-confidence AI detection' },
    ],
    recommended_action: 'Schedule repair within 1 week. Monitor for escalation.',
    latitude: 28.6579,
    longitude: 77.2301,
    address: 'HC Sen Marg, Chandni Chowk, New Delhi 110006',
    ai_detections: [{ label: 'accumulated_waste', confidence: 0.85, bbox: [80, 150, 350, 400], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[4].id,
    admin_remarks: 'Cleared by morning compactor shift and sanitized.',
    resolution_verified: true,
    resolution_score: 78,
    resolution_verdict: 'improved',
    days_ago: 14,
    resolved_days_ago: 11,
  },
  {
    id: '22222222-2222-4222-8222-222222222207',
    category: 'open_manhole',
    description: 'Missing iron grate over roadside sewer chamber in Dwarka Sector 10 market road.',
    status: 'resolved',
    risk_score: 93,
    risk_category: 'critical',
    risk_factors: [
      { factor: 'Category severity', contribution: 88, reason: 'open_manhole has base risk of 88' },
      { factor: 'AI detection confidence', contribution: 5, reason: 'High-confidence AI detection' },
    ],
    recommended_action: 'Immediate action required. Alert emergency services and dispatch repair team within 24 hours.',
    latitude: 28.5812,
    longitude: 77.0589,
    address: 'Sector 10 Market Road, Dwarka, New Delhi 110075',
    ai_detections: [{ label: 'circular_ground_opening', confidence: 0.83, bbox: [155, 225, 285, 345], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[1].id,
    admin_remarks: 'Replaced with heavy-duty SFRC manhole cover.',
    resolution_verified: true,
    resolution_score: 84,
    resolution_verdict: 'improved',
    days_ago: 25,
    resolved_days_ago: 22,
  },
  {
    id: '22222222-2222-4222-8222-222222222208',
    category: 'pothole',
    description: 'Cluster of potholes forming water-logged trench near Rohini Sector 7 intersection.',
    status: 'reported',
    risk_score: 76,
    risk_category: 'critical',
    risk_factors: [
      { factor: 'Category severity', contribution: 68, reason: 'pothole has base risk of 68' },
      { factor: 'Issue age', contribution: 8, reason: 'Issue unresolved for over 7 days' },
    ],
    recommended_action: 'Immediate action required. Alert emergency services and dispatch repair team within 24 hours.',
    latitude: 28.7126,
    longitude: 77.1182,
    address: 'Dr. Bhimrao Ambedkar Marg, Rohini Sector 7, Delhi 110085',
    ai_detections: [{ label: 'road_surface_anomaly', confidence: 0.74, bbox: [120, 200, 280, 310], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: null,
    admin_remarks: null,
    days_ago: 9,
  },
  {
    id: '22222222-2222-4222-8222-222222222209',
    category: 'water_leakage',
    description: 'Continuous valve leakage near Laxmi Nagar Metro pillar 34 wasting potable water.',
    status: 'resolved',
    risk_score: 52,
    risk_category: 'high',
    risk_factors: [
      { factor: 'Category severity', contribution: 52, reason: 'water_leakage has base risk of 52' },
    ],
    recommended_action: 'Prioritize repair within 72 hours. Assign to relevant department immediately.',
    latitude: 28.6305,
    longitude: 77.2775,
    address: 'Vikas Marg, Laxmi Nagar, Delhi 110092',
    ai_detections: [{ label: 'water_on_surface', confidence: 0.71, bbox: [105, 115, 430, 395], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[2].id,
    admin_remarks: 'Gasket replaced and pressure tested.',
    resolution_verified: true,
    resolution_score: 72,
    resolution_verdict: 'improved',
    days_ago: 38,
    resolved_days_ago: 35,
  },
  {
    id: '22222222-2222-4222-8222-222222222210',
    category: 'garbage',
    description: 'Construction debris and mixed solid waste dumped along Janpath service road.',
    status: 'rejected',
    risk_score: 38,
    risk_category: 'medium',
    risk_factors: [
      { factor: 'Category severity', contribution: 38, reason: 'garbage has base risk of 38' },
    ],
    recommended_action: 'Schedule repair within 1 week. Monitor for escalation.',
    latitude: 28.6186,
    longitude: 77.2194,
    address: 'Janpath Road, Near India Gate, New Delhi 110001',
    ai_detections: [{ label: 'litter_pile', confidence: 0.67, bbox: [190, 175, 410, 375], note: 'DEMO' }],
    ai_mode: 'demo',
    assigned_department: DEPARTMENTS[4].id,
    admin_remarks: 'Duplicate/private renovation debris already cleared by contractor.',
    days_ago: 5,
  },
];

async function initDb() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(SCHEMA_SQL);

    // Seed admin user
    const passwordHash = await bcrypt.hash('admin123', 10);
    await client.query(
      `INSERT INTO users (id, name, email, password_hash, phone, role)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING`,
      [ADMIN_ID, 'CivicEye Admin', 'admin@civiceye.in', passwordHash, '+91-11-23456789', 'admin']
    );

    const adminLookup = await client.query(
      `SELECT id FROM users WHERE email = $1`,
      ['admin@civiceye.in']
    );
    const seedUserId = adminLookup.rows[0]?.id || ADMIN_ID;

    // Seed 5 departments
    for (const dept of DEPARTMENTS) {
      await client.query(
        `INSERT INTO departments (id, name, type, contact_email, contact_phone)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [dept.id, dept.name, dept.type, dept.contact_email, dept.contact_phone]
      );
    }

    // Seed 10 sample reports across Delhi
    for (const r of SAMPLE_REPORTS) {
      const createdAt = new Date(Date.now() - r.days_ago * 24 * 60 * 60 * 1000);
      const updatedAt = r.resolved_days_ago
        ? new Date(Date.now() - r.resolved_days_ago * 24 * 60 * 60 * 1000)
        : createdAt;

      const insertRes = await client.query(
        `INSERT INTO reports (
          id, user_id, category, description, status, risk_score, risk_category,
          risk_factors, recommended_action, latitude, longitude, address,
          resolution_verified, resolution_score, resolution_verdict,
          ai_detections, ai_mode, assigned_department, admin_remarks,
          created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8::jsonb, $9, $10, $11, $12,
          $13, $14, $15,
          $16::jsonb, $17, $18, $19,
          $20, $21
        )
        ON CONFLICT (id) DO NOTHING
        RETURNING id`,
        [
          r.id,
          seedUserId,
          r.category,
          r.description,
          r.status,
          r.risk_score,
          r.risk_category,
          JSON.stringify(r.risk_factors),
          r.recommended_action,
          r.latitude,
          r.longitude,
          r.address,
          Boolean(r.resolution_verified),
          r.resolution_score || null,
          r.resolution_verdict || null,
          JSON.stringify(r.ai_detections),
          r.ai_mode,
          r.assigned_department,
          r.admin_remarks,
          createdAt,
          updatedAt,
        ]
      );

      if (insertRes.rowCount > 0) {
        await client.query(
          `INSERT INTO report_history (report_id, changed_by, old_status, new_status, remark, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [r.id, seedUserId, null, 'reported', 'Initial citizen report logged', createdAt]
        );

        if (r.status !== 'reported') {
          await client.query(
            `INSERT INTO report_history (report_id, changed_by, old_status, new_status, remark, created_at)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [r.id, seedUserId, 'reported', r.status, r.admin_remarks || `Status updated to ${r.status}`, updatedAt]
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log('CivicEye AI database schema and seed data initialized successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to initialize database:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  initDb()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async () => {
      await pool.end();
      process.exit(1);
    });
}

module.exports = { initDb };
