from __future__ import annotations

import math
import random
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple


DEPARTMENTS = [
    {"code": "GEN", "name": "General Medicine", "base_rate": 14, "avg_consult": 10},
    {"code": "EMG", "name": "Emergency & Trauma", "base_rate": 9, "avg_consult": 8},
    {"code": "CRD", "name": "Cardiology", "base_rate": 7, "avg_consult": 15},
    {"code": "PED", "name": "Pediatrics", "base_rate": 10, "avg_consult": 12},
    {"code": "ORT", "name": "Orthopedics", "base_rate": 8, "avg_consult": 14},
]

FEATURE_COLUMNS = [
    "dept_idx",
    "day_of_week",
    "hour",
    "is_weekend",
    "booked_appointments",
    "recent_checkins",
    "walk_in_rate",
    "cancellation_count",
    "available_doctors",
    "prev_hour_wait_min",
]


@dataclass
class ModelEvaluation:
    model_name: str
    mae: float
    rmse: float
    department_errors: Dict[str, Dict[str, float]]
    period_errors: Dict[str, Dict[str, float]]


class _TreeNode:
    __slots__ = ("feature_idx", "threshold", "left", "right", "value")

    def __init__(self, feature_idx: int = -1, threshold: float = 0.0, left=None, right=None, value: float = 0.0):
        self.feature_idx = feature_idx
        self.threshold = threshold
        self.left = left
        self.right = right
        self.value = value


class PureDecisionTreeRegressor:
    """Pure-Python CART Decision Tree Regressor (zero native DLL dependencies)."""

    def __init__(self, max_depth: int = 5, min_samples_split: int = 8, max_features: Optional[int] = None, rng: Optional[random.Random] = None):
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.max_features = max_features
        self.rng = rng or random.Random(42)
        self.root: Optional[_TreeNode] = None

    def fit(self, X: List[List[float]], y: List[float]):
        self.root = self._build(X, y, 0)

    def _build(self, X: List[List[float]], y: List[float], depth: int) -> _TreeNode:
        n = len(y)
        mean_val = sum(y) / n
        if depth >= self.max_depth or n < self.min_samples_split:
            return _TreeNode(value=mean_val)

        num_features = len(X[0])
        feat_indices = list(range(num_features))
        if self.max_features and self.max_features < num_features:
            feat_indices = self.rng.sample(feat_indices, self.max_features)

        best_gain = 0.0
        best_feat = -1
        best_thresh = 0.0
        total_var = sum((v - mean_val) ** 2 for v in y)

        for f in feat_indices:
            vals = sorted({row[f] for row in X})
            if len(vals) <= 1:
                continue
            # Sample up to 10 candidate split thresholds for fast training
            step = max(1, len(vals) // 10)
            candidates = vals[::step]
            for thresh in candidates:
                left_y = [y[i] for i in range(n) if X[i][f] <= thresh]
                right_y = [y[i] for i in range(n) if X[i][f] > thresh]
                if len(left_y) < 3 or len(right_y) < 3:
                    continue
                lm = sum(left_y) / len(left_y)
                rm = sum(right_y) / len(right_y)
                err = sum((v - lm) ** 2 for v in left_y) + sum((v - rm) ** 2 for v in right_y)
                gain = total_var - err
                if gain > best_gain:
                    best_gain = gain
                    best_feat = f
                    best_thresh = thresh

        if best_feat == -1:
            return _TreeNode(value=mean_val)

        left_X = [X[i] for i in range(n) if X[i][best_feat] <= best_thresh]
        left_y = [y[i] for i in range(n) if X[i][best_feat] <= best_thresh]
        right_X = [X[i] for i in range(n) if X[i][best_feat] > best_thresh]
        right_y = [y[i] for i in range(n) if X[i][best_feat] > best_thresh]
        return _TreeNode(
            feature_idx=best_feat,
            threshold=best_thresh,
            left=self._build(left_X, left_y, depth + 1),
            right=self._build(right_X, right_y, depth + 1),
        )

    def _predict_one(self, row: List[float], node: _TreeNode) -> float:
        while node.feature_idx != -1:
            node = node.left if row[node.feature_idx] <= node.threshold else node.right
        return node.value

    def predict(self, X: List[List[float]]) -> List[float]:
        return [self._predict_one(row, self.root) for row in X]


class PureRandomForestRegressor:
    def __init__(self, n_estimators: int = 18, max_depth: int = 6, seed: int = 42):
        self.n_estimators = n_estimators
        self.max_depth = max_depth
        self.rng = random.Random(seed)
        self.trees: List[PureDecisionTreeRegressor] = []

    def fit(self, X: List[List[float]], y: List[float]):
        n = len(X)
        self.trees = []
        max_feats = max(3, int(math.sqrt(len(X[0]))))
        for _ in range(self.n_estimators):
            idxs = [self.rng.randrange(n) for _ in range(n)]
            bx = [X[i] for i in idxs]
            by = [y[i] for i in idxs]
            tree = PureDecisionTreeRegressor(max_depth=self.max_depth, max_features=max_feats, rng=self.rng)
            tree.fit(bx, by)
            self.trees.append(tree)

    def predict(self, X: List[List[float]]) -> List[float]:
        all_preds = [t.predict(X) for t in self.trees]
        return [sum(all_preds[t][i] for t in range(len(self.trees))) / len(self.trees) for i in range(len(X))]


class PureGradientBoostingRegressor:
    def __init__(self, n_estimators: int = 24, learning_rate: float = 0.14, max_depth: int = 4):
        self.n_estimators = n_estimators
        self.learning_rate = learning_rate
        self.max_depth = max_depth
        self.init_val = 0.0
        self.trees: List[PureDecisionTreeRegressor] = []

    def fit(self, X: List[List[float]], y: List[float]):
        self.init_val = sum(y) / len(y)
        preds = [self.init_val] * len(y)
        self.trees = []
        for _ in range(self.n_estimators):
            residuals = [y[i] - preds[i] for i in range(len(y))]
            tree = PureDecisionTreeRegressor(max_depth=self.max_depth)
            tree.fit(X, residuals)
            step = tree.predict(X)
            preds = [preds[i] + self.learning_rate * step[i] for i in range(len(y))]
            self.trees.append(tree)

    def predict(self, X: List[List[float]]) -> List[float]:
        preds = [self.init_val] * len(X)
        for tree in self.trees:
            step = tree.predict(X)
            preds = [preds[i] + self.learning_rate * step[i] for i in range(len(X))]
        return preds


def _mae(y_true: List[float], y_pred: List[float]) -> float:
    return sum(abs(a - b) for a, b in zip(y_true, y_pred)) / len(y_true)


def _rmse(y_true: List[float], y_pred: List[float]) -> float:
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(y_true, y_pred)) / len(y_true))


class CrowdPredictionEngine:
    """
    Data-driven hospital crowd forecasting engine.
    Compares a statistical baseline against Random Forest and Gradient Boosting
    using strict time-based train/test splitting to prevent data leakage.
    """

    def __init__(self):
        self.is_trained = False
        self.is_synthetic_demo = True
        self.best_model_name = "Gradient Boosting Regressor"
        self.best_model = None
        self.evaluations: List[ModelEvaluation] = []
        self.best_rmse = 2.5
        self.best_mae = 1.8
        self.training_rows = 0
        self.test_rows = 0
        self.train_and_evaluate_synthetic()

    def generate_synthetic_hospital_history(self, days: int = 90, seed: int = 42) -> List[dict]:
        """
        Generates synthetic historical hourly hospital traffic data for demonstration.
        Structured identically to real hospital EHR/OPD logs so real data can replace it seamlessly.
        """
        rng = random.Random(seed)
        rows = []
        start_date = datetime(2026, 8, 1, 8, 0)

        for day_offset in range(days):
            current_day = start_date + timedelta(days=day_offset)
            dow = current_day.weekday()
            is_weekend = 1 if dow >= 5 else 0

            for hour in range(8, 20):
                hour_factor = 1.0
                if 9 <= hour <= 11:
                    hour_factor = 1.65
                elif 12 <= hour <= 14:
                    hour_factor = 1.15
                elif 17 <= hour <= 19:
                    hour_factor = 1.35
                elif hour >= 19:
                    hour_factor = 0.7

                for dept_idx, dept in enumerate(DEPARTMENTS):
                    base = dept["base_rate"]
                    dow_factor = 1.22 if dow == 0 else (0.72 if is_weekend and dept["code"] != "EMG" else 1.0)
                    available_doctors = max(1, int(round((3 if hour < 17 else 2) - (1 if is_weekend else 0))))
                    booked = max(1, int(round(base * hour_factor * dow_factor * 0.65 + rng.gauss(0, 1.5))))
                    cancellations = max(0, min(booked, int(round(booked * 0.12 + rng.uniform(-0.5, 0.8)))))
                    recent_checkins = max(0, booked - cancellations + rng.randint(-2, 2))
                    walk_in_rate = round(rng.uniform(2.0, 7.0) * hour_factor * (1.2 if dept["code"] == "EMG" else 1.0), 2)
                    prev_wait = max(5.0, (recent_checkins + walk_in_rate) * dept["avg_consult"] / max(1, available_doctors) * 0.42 + rng.gauss(0, 2.5))

                    expected_arrivals = (
                        0.72 * (booked - cancellations)
                        + 1.05 * walk_in_rate
                        + 0.25 * recent_checkins
                        + (2.5 if 9 <= hour <= 11 else 0.0)
                        - 0.6 * available_doctors
                    )
                    actual_patient_count = max(1.0, round(expected_arrivals + rng.gauss(0, 1.6), 1))

                    rows.append({
                        "timestamp": current_day.replace(hour=hour),
                        "dept_idx": dept_idx,
                        "department_code": dept["code"],
                        "department_name": dept["name"],
                        "day_of_week": dow,
                        "hour": hour,
                        "is_weekend": is_weekend,
                        "booked_appointments": booked,
                        "recent_checkins": recent_checkins,
                        "walk_in_rate": walk_in_rate,
                        "cancellation_count": cancellations,
                        "available_doctors": available_doctors,
                        "prev_hour_wait_min": round(prev_wait, 1),
                        "actual_patient_count": actual_patient_count,
                    })

        return rows

    @staticmethod
    def _time_period(hour: int) -> str:
        if hour < 12:
            return "Morning (08:00-12:00)"
        if hour < 16:
            return "Afternoon (12:00-16:00)"
        return "Evening (16:00-20:00)"

    def _compute_breakdown(self, test_rows: List[dict], preds: List[float]) -> Tuple[dict, dict]:
        dept_groups: Dict[str, Tuple[List[float], List[float]]] = {}
        period_groups: Dict[str, Tuple[List[float], List[float]]] = {}

        for row, pred in zip(test_rows, preds):
            y = row["actual_patient_count"]
            code = row["department_code"]
            period = self._time_period(row["hour"])
            dept_groups.setdefault(code, ([], []))
            dept_groups[code][0].append(y)
            dept_groups[code][1].append(pred)
            period_groups.setdefault(period, ([], []))
            period_groups[period][0].append(y)
            period_groups[period][1].append(pred)

        dept_errors = {
            code: {"mae": round(_mae(yt, yp), 3), "rmse": round(_rmse(yt, yp), 3)}
            for code, (yt, yp) in dept_groups.items()
        }
        period_errors = {
            per: {"mae": round(_mae(yt, yp), 3), "rmse": round(_rmse(yt, yp), 3)}
            for per, (yt, yp) in period_groups.items()
        }
        return dept_errors, period_errors

    @staticmethod
    def _to_matrix(rows: List[dict]) -> Tuple[List[List[float]], List[float]]:
        X = [[float(r[col]) for col in FEATURE_COLUMNS] for r in rows]
        y = [float(r["actual_patient_count"]) for r in rows]
        return X, y

    def train_and_evaluate(self, rows: List[dict], is_synthetic_demo: bool = True):
        sorted_rows = sorted(rows, key=lambda r: r["timestamp"])
        split_idx = int(len(sorted_rows) * 0.75)
        train_rows = sorted_rows[:split_idx]
        test_rows = sorted_rows[split_idx:]

        self.training_rows = len(train_rows)
        self.test_rows = len(test_rows)
        self.is_synthetic_demo = is_synthetic_demo

        X_train, y_train = self._to_matrix(train_rows)
        X_test, y_test = self._to_matrix(test_rows)

        # 1. Baseline Statistical Model: historical mean by (dept_idx, day_of_week, hour)
        buckets: Dict[Tuple[int, int, int], List[float]] = {}
        dept_buckets: Dict[int, List[float]] = {}
        for r in train_rows:
            key = (r["dept_idx"], r["day_of_week"], r["hour"])
            buckets.setdefault(key, []).append(r["actual_patient_count"])
            dept_buckets.setdefault(r["dept_idx"], []).append(r["actual_patient_count"])
        grouped_means = {k: sum(v) / len(v) for k, v in buckets.items()}
        dept_means = {k: sum(v) / len(v) for k, v in dept_buckets.items()}
        global_mean = sum(y_train) / len(y_train)

        baseline_preds = [
            grouped_means.get((r["dept_idx"], r["day_of_week"], r["hour"]), dept_means.get(r["dept_idx"], global_mean))
            for r in test_rows
        ]
        b_mae = round(_mae(y_test, baseline_preds), 3)
        b_rmse = round(_rmse(y_test, baseline_preds), 3)
        b_dept, b_period = self._compute_breakdown(test_rows, baseline_preds)

        # 2. Random Forest Regressor
        rf = PureRandomForestRegressor(n_estimators=18, max_depth=6, seed=42)
        rf.fit(X_train, y_train)
        rf_preds = rf.predict(X_test)
        rf_mae = round(_mae(y_test, rf_preds), 3)
        rf_rmse = round(_rmse(y_test, rf_preds), 3)
        rf_dept, rf_period = self._compute_breakdown(test_rows, rf_preds)

        # 3. Gradient Boosting Regressor
        gbr = PureGradientBoostingRegressor(n_estimators=24, learning_rate=0.14, max_depth=4)
        gbr.fit(X_train, y_train)
        gbr_preds = gbr.predict(X_test)
        gbr_mae = round(_mae(y_test, gbr_preds), 3)
        gbr_rmse = round(_rmse(y_test, gbr_preds), 3)
        gbr_dept, gbr_period = self._compute_breakdown(test_rows, gbr_preds)

        self.evaluations = [
            ModelEvaluation("Statistical Baseline (Historical Mean)", b_mae, b_rmse, b_dept, b_period),
            ModelEvaluation("Random Forest Regressor", rf_mae, rf_rmse, rf_dept, rf_period),
            ModelEvaluation("Gradient Boosting Regressor", gbr_mae, gbr_rmse, gbr_dept, gbr_period),
        ]

        if gbr_rmse <= rf_rmse:
            self.best_model = gbr
            self.best_model_name = "Gradient Boosting Regressor"
            self.best_mae = gbr_mae
            self.best_rmse = gbr_rmse
        else:
            self.best_model = rf
            self.best_model_name = "Random Forest Regressor"
            self.best_mae = rf_mae
            self.best_rmse = rf_rmse

        self.is_trained = True

    def train_and_evaluate_synthetic(self):
        rows = self.generate_synthetic_hospital_history(days=90, seed=42)
        self.train_and_evaluate(rows, is_synthetic_demo=True)

    @staticmethod
    def classify_crowd_level(predicted_count: float, available_doctors: int) -> str:
        load_per_doc = predicted_count / max(1, available_doctors)
        if load_per_doc >= 8.0:
            return "HIGH"
        if load_per_doc >= 4.5:
            return "MODERATE"
        return "LOW"

    def predict_hourly_load(
        self,
        dept_code: str,
        day_of_week: int,
        hour: int,
        booked_appointments: int,
        recent_checkins: int,
        walk_in_rate: float,
        cancellation_count: int,
        available_doctors: int,
        prev_hour_wait_min: float,
    ) -> dict:
        dept_idx = next((i for i, d in enumerate(DEPARTMENTS) if d["code"] == dept_code), 0)
        avg_consult = DEPARTMENTS[dept_idx]["avg_consult"]
        is_weekend = 1 if day_of_week >= 5 else 0

        features = [[
            float(dept_idx),
            float(day_of_week),
            float(hour),
            float(is_weekend),
            float(booked_appointments),
            float(recent_checkins),
            float(walk_in_rate),
            float(cancellation_count),
            float(max(1, available_doctors)),
            float(prev_hour_wait_min),
        ]]

        pred_count = max(1.0, float(self.best_model.predict(features)[0]))
        ci_margin = max(1.5, self.best_rmse * 1.28)
        est_wait_min = max(5, int(round((pred_count * avg_consult) / max(1, available_doctors) * 0.55)))
        crowd_level = self.classify_crowd_level(pred_count, available_doctors)

        return {
            "department_code": dept_code,
            "department_name": DEPARTMENTS[dept_idx]["name"],
            "predicted_patient_count": round(pred_count, 1),
            "confidence_lower": round(max(0.0, pred_count - ci_margin), 1),
            "confidence_upper": round(pred_count + ci_margin, 1),
            "estimated_wait_minutes": est_wait_min,
            "crowd_level": crowd_level,
            "model_name": self.best_model_name,
            "is_demo_prediction": self.is_synthetic_demo,
        }

    def forecast_hospital(self, hospital_id: int, target_dt: Optional[datetime] = None) -> dict:
        now = target_dt or datetime.now()
        dow = now.weekday()
        base_hour = max(8, min(18, now.hour))

        dept_forecasts = []
        hourly_curve = []

        for dept in DEPARTMENTS:
            h1 = self.predict_hourly_load(
                dept_code=dept["code"],
                day_of_week=dow,
                hour=base_hour,
                booked_appointments=max(2, int(dept["base_rate"] * 0.7)),
                recent_checkins=max(1, int(dept["base_rate"] * 0.55)),
                walk_in_rate=4.2 if dept["code"] == "EMG" else 3.1,
                cancellation_count=1,
                available_doctors=3 if base_hour < 16 else 2,
                prev_hour_wait_min=18.0,
            )
            h3_counts = []
            for offset in range(3):
                hr = min(19, base_hour + offset)
                pred_hr = self.predict_hourly_load(
                    dept_code=dept["code"],
                    day_of_week=dow,
                    hour=hr,
                    booked_appointments=max(2, int(dept["base_rate"] * (0.9 if 9 <= hr <= 11 else 0.6))),
                    recent_checkins=max(1, int(dept["base_rate"] * 0.5)),
                    walk_in_rate=4.0 if dept["code"] == "EMG" else 2.8,
                    cancellation_count=1,
                    available_doctors=3 if hr < 16 else 2,
                    prev_hour_wait_min=float(h1["estimated_wait_minutes"]),
                )
                h3_counts.append(pred_hr["predicted_patient_count"])

            dept_forecasts.append({
                "department_code": dept["code"],
                "department_name": dept["name"],
                "next_1h_patients": h1["predicted_patient_count"],
                "next_3h_patients": round(sum(h3_counts), 1),
                "estimated_wait_minutes": h1["estimated_wait_minutes"],
                "crowd_level": h1["crowd_level"],
                "confidence_interval": [h1["confidence_lower"], h1["confidence_upper"]],
            })

        for hr in range(8, 20):
            total_hr = 0.0
            for dept in DEPARTMENTS:
                hr_factor = 1.55 if 9 <= hr <= 11 else (1.3 if 17 <= hr <= 18 else 0.9)
                p = self.predict_hourly_load(
                    dept_code=dept["code"],
                    day_of_week=dow,
                    hour=hr,
                    booked_appointments=max(1, int(dept["base_rate"] * 0.65 * hr_factor)),
                    recent_checkins=max(1, int(dept["base_rate"] * 0.5 * hr_factor)),
                    walk_in_rate=3.2 * hr_factor,
                    cancellation_count=1,
                    available_doctors=3 if hr < 16 else 2,
                    prev_hour_wait_min=16.0,
                )
                total_hr += p["predicted_patient_count"]
            hourly_curve.append({
                "hour_label": f"{hr:02d}:00",
                "predicted_total_patients": round(total_hr, 1),
                "crowd_level": "HIGH" if total_hr >= 75 else ("MODERATE" if total_hr >= 50 else "LOW"),
            })

        peak_hours = [h["hour_label"] for h in sorted(hourly_curve, key=lambda x: x["predicted_total_patients"], reverse=True)[:3]]

        return {
            "hospital_id": hospital_id,
            "generated_at": now.isoformat(),
            "model_name": self.best_model_name,
            "is_demo_prediction": self.is_synthetic_demo,
            "data_source_label": "Synthetic Demonstration Data (90-day hospital simulation)" if self.is_synthetic_demo else "Live Hospital EHR Data",
            "model_mae": self.best_mae,
            "model_rmse": self.best_rmse,
            "next_1h_total_patients": round(sum(d["next_1h_patients"] for d in dept_forecasts), 1),
            "next_3h_total_patients": round(sum(d["next_3h_patients"] for d in dept_forecasts), 1),
            "peak_hours": peak_hours,
            "departments": dept_forecasts,
            "hourly_curve": hourly_curve,
        }

    def get_slot_recommendations(self, dept_code: str, booked_slots: List[str], day_of_week: int) -> List[dict]:
        candidate_slots = [
            ("09:00 AM", 9),
            ("10:30 AM", 10),
            ("12:00 PM", 12),
            ("02:00 PM", 14),
            ("03:30 PM", 15),
            ("05:00 PM", 17),
        ]
        results = []
        for label, hr in candidate_slots:
            is_taken = label in booked_slots
            hr_factor = 1.7 if 9 <= hr <= 11 else (1.35 if hr >= 17 else 0.75)
            pred = self.predict_hourly_load(
                dept_code=dept_code,
                day_of_week=day_of_week,
                hour=hr,
                booked_appointments=int(10 * hr_factor),
                recent_checkins=int(8 * hr_factor),
                walk_in_rate=3.0 * hr_factor,
                cancellation_count=1,
                available_doctors=3 if hr < 16 else 2,
                prev_hour_wait_min=15.0 * hr_factor,
            )
            results.append({
                "slot_time": label,
                "is_available": not is_taken,
                "crowd_level": pred["crowd_level"],
                "predicted_wait_minutes": pred["estimated_wait_minutes"],
                "predicted_patients": pred["predicted_patient_count"],
                "is_recommended": False,
                "is_demo_prediction": self.is_synthetic_demo,
            })

        available = [r for r in results if r["is_available"]]
        if available:
            best = min(available, key=lambda x: x["predicted_wait_minutes"])
            best["is_recommended"] = True

        return results

    def get_evaluation_report(self) -> dict:
        return {
            "split_strategy": "Time-based 75% train / 25% test split (no data leakage)",
            "training_rows": self.training_rows,
            "test_rows": self.test_rows,
            "selected_model": self.best_model_name,
            "is_synthetic_demo": self.is_synthetic_demo,
            "models": [
                {
                    "model_name": e.model_name,
                    "mae": e.mae,
                    "rmse": e.rmse,
                    "department_errors": e.department_errors,
                    "period_errors": e.period_errors,
                }
                for e in self.evaluations
            ],
        }


crowd_engine = CrowdPredictionEngine()
