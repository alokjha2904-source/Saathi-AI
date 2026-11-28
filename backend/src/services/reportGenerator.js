/**
 * AI Report Generator
 * Mode 1: AWS Bedrock Claude (when AWS credentials are configured)
 * Mode 2: Local template-based fallback (when AWS is not configured)
 * The active mode is clearly labeled in every response.
 */

const DEFAULT_MODEL_ID = 'anthropic.claude-3-sonnet-20240229-v1:0';

function isBedrockAvailable() {
  return Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
}

async function callBedrock(prompt) {
  const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
  const modelId = process.env.AWS_BEDROCK_MODEL_ID || DEFAULT_MODEL_ID;
  const client = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'ap-south-1',
  });

  const payload = {
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: 1500,
    temperature: 0.3,
    messages: [{ role: 'user', content: prompt }],
  };

  const command = new InvokeModelCommand({
    modelId,
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify(payload),
  });

  const response = await client.send(command);
  const rawBody = new TextDecoder().decode(response.body);
  const parsed = JSON.parse(rawBody);
  const text = parsed?.content?.[0]?.text;

  if (!text) {
    throw new Error('Empty response received from AWS Bedrock.');
  }

  return { text, modelId };
}

function formatCategoryLabel(category) {
  return String(category || 'other')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function generateWeeklyReportLocal(data) {
  const {
    totalReports = 0,
    criticalCount = 0,
    resolvedCount = 0,
    categoryBreakdown = [],
    topAreas = [],
    avgResolutionDays = 0,
  } = data || {};

  const resolutionRate = totalReports > 0 ? Math.round((resolvedCount / totalReports) * 100) : 0;

  const categoryLines = categoryBreakdown.length
    ? categoryBreakdown
        .map((c) => `- **${formatCategoryLabel(c.category)}**: ${c.count} reports`)
        .join('\n')
    : '- No reports filed during this 7-day window.';

  const areaLines = topAreas.length
    ? topAreas
        .map((a, idx) => `${idx + 1}. **${a.area || `${a.lat}, ${a.lng}`}** — ${a.count} incident(s)`)
        .join('\n')
    : '1. No geographic hotspots recorded in this period.';

  return [
    '# CivicEye AI — Weekly Municipal Infrastructure Briefing',
    '> **Generation Mode:** LOCAL TEMPLATE MODE — Not AWS Bedrock',
    '',
    '## Executive Summary',
    `- **Total Reports (Last 7 Days):** ${totalReports}`,
    `- **Critical-Risk Issues:** ${criticalCount}`,
    `- **Resolved Issues:** ${resolvedCount} (${resolutionRate}% resolution rate)`,
    `- **Average Resolution Time:** ${avgResolutionDays} day(s)`,
    '',
    '## Category Breakdown',
    categoryLines,
    '',
    '## Top Hotspot Areas',
    areaLines,
    '',
    '## Recommended Operational Priorities',
    criticalCount > 0
      ? `- Immediately dispatch rapid-response teams to the **${criticalCount} critical-risk** incident(s), prioritizing open manholes and severe road hazards.`
      : '- No critical hazards active in the last 7 days; continue preventive road and drainage inspections.',
    '- Review duplicate clusters in the Admin Portal to consolidate field crew routing.',
    '- Verify uploaded resolution photos manually before closing high-risk tickets.',
  ].join('\n');
}

function generateCriticalSummaryLocal(data) {
  const { criticalReports = [], totalCritical = 0, byCategory = [] } = data || {};

  const categoryLines = byCategory.length
    ? byCategory.map((c) => `- **${formatCategoryLabel(c.category)}**: ${c.count}`).join('\n')
    : '- None';

  const reportLines = criticalReports.length
    ? criticalReports
        .slice(0, 15)
        .map(
          (r, idx) =>
            `${idx + 1}. **[Score ${r.risk_score}/100 | ${formatCategoryLabel(r.category)}]** ${r.address || `${r.latitude}, ${r.longitude}`} — Status: \`${r.status}\`\n   - _Issue:_ ${r.description || 'No description provided'}\n   - _Action:_ ${r.recommended_action || 'Immediate inspection required'}`
        )
        .join('\n')
    : '_No active critical-risk reports found._';

  return [
    '# CivicEye AI — Critical Hazard Triage Summary',
    '> **Generation Mode:** LOCAL TEMPLATE MODE — Not AWS Bedrock',
    '',
    `## Active Critical Overview (${totalCritical} total)`,
    categoryLines,
    '',
    '## Priority Incident Queue',
    reportLines,
  ].join('\n');
}

function generateAreaReportLocal(data, area) {
  const {
    totalReports = 0,
    resolvedCount = 0,
    criticalCount = 0,
    categoryBreakdown = [],
    reports = [],
  } = data || {};

  const resolutionRate = totalReports > 0 ? Math.round((resolvedCount / totalReports) * 100) : 0;

  const categoryLines = categoryBreakdown.length
    ? categoryBreakdown.map((c) => `- **${formatCategoryLabel(c.category)}**: ${c.count}`).join('\n')
    : '- No category records for this area.';

  const recentLines = reports.length
    ? reports
        .slice(0, 10)
        .map(
          (r, idx) =>
            `${idx + 1}. **${formatCategoryLabel(r.category)}** (Risk: ${r.risk_score}/100, ${r.risk_category}) — \`${r.status}\` | ${r.address || `${r.latitude}, ${r.longitude}`}`
        )
        .join('\n')
    : '_No matching reports found for this area._';

  return [
    `# CivicEye AI — Area Infrastructure Assessment: ${area}`,
    '> **Generation Mode:** LOCAL TEMPLATE MODE — Not AWS Bedrock',
    '',
    '## Area Metrics',
    `- **Total Reports Matched:** ${totalReports}`,
    `- **Critical Issues:** ${criticalCount}`,
    `- **Resolved Issues:** ${resolvedCount} (${resolutionRate}%)`,
    '',
    '## Issue Composition',
    categoryLines,
    '',
    '## Recent Incidents in Area',
    recentLines,
  ].join('\n');
}

async function generateWithFallback(prompt, localGeneratorFn) {
  const generatedAt = new Date().toISOString();

  if (isBedrockAvailable()) {
    try {
      const { text, modelId } = await callBedrock(prompt);
      return {
        report: text,
        mode: 'aws-bedrock',
        model: modelId,
        generated_at: generatedAt,
      };
    } catch (err) {
      console.warn('[ReportGenerator] AWS Bedrock failed; falling back to local template:', err.message);
    }
  }

  return {
    report: localGeneratorFn(),
    mode: 'local-template',
    model: 'rule-based',
    generated_at: generatedAt,
  };
}

/**
 * Generate a 7-day executive municipal summary report.
 */
async function generateWeeklyReport(data) {
  const prompt = [
    'You are a senior municipal infrastructure analyst for CivicEye AI in India.',
    'Generate a concise, actionable Markdown weekly briefing strictly from the following real database metrics. Do not invent numbers.',
    JSON.stringify(data, null, 2),
  ].join('\n\n');

  return generateWithFallback(prompt, () => generateWeeklyReportLocal(data));
}

/**
 * Generate a triage summary of active critical-risk infrastructure hazards.
 */
async function generateCriticalSummary(data) {
  const prompt = [
    'You are an emergency municipal dispatch analyst for CivicEye AI in India.',
    'Summarize these critical-risk infrastructure reports into an actionable Markdown dispatch briefing strictly using the provided data.',
    JSON.stringify(data, null, 2),
  ].join('\n\n');

  return generateWithFallback(prompt, () => generateCriticalSummaryLocal(data));
}

/**
 * Generate a localized infrastructure status report for a given area/locality.
 */
async function generateAreaReport(data, area) {
  const prompt = [
    `You are a civic infrastructure planner analyzing reports for "${area}" in India.`,
    'Produce a structured Markdown assessment strictly using the provided metrics and report list.',
    JSON.stringify({ area, ...data }, null, 2),
  ].join('\n\n');

  return generateWithFallback(prompt, () => generateAreaReportLocal(data, area));
}

module.exports = {
  isBedrockAvailable,
  generateWeeklyReport,
  generateCriticalSummary,
  generateAreaReport,
};
