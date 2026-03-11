from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List
import math


@dataclass
class ZoneInput:
    name: str
    vehicle_count: int
    avg_speed_kmph: float
    emergency_vehicle_count: int
    bus_count: int
    pedestrian_density: float
    incident_score: float
    rain_level: float
    peak_hour_factor: float


class HybridCongestionPredictor:
    """A hackathon-friendly hybrid engine.

    In production, replace these weighted scores with trained ML/DL models:
    - YOLOv8 for vehicle / ambulance detection
    - LSTM for congestion forecasting
    - RL agent for signal optimization
    """

    def predict_congestion_score(self, zone: ZoneInput) -> float:
        density_score = min(zone.vehicle_count / 120.0, 1.5)
        speed_penalty = max(0.0, (45.0 - zone.avg_speed_kmph) / 45.0)
        emergency_boost = min(zone.emergency_vehicle_count * 0.35, 1.0)
        bus_boost = min(zone.bus_count * 0.05, 0.4)
        pedestrian_boost = min(zone.pedestrian_density * 0.25, 0.4)
        incident_boost = min(zone.incident_score * 0.8, 1.0)
        rain_boost = min(zone.rain_level * 0.25, 0.3)

        score = (
            0.30 * density_score
            + 0.20 * speed_penalty
            + 0.12 * zone.peak_hour_factor
            + 0.12 * emergency_boost
            + 0.08 * bus_boost
            + 0.08 * pedestrian_boost
            + 0.07 * incident_boost
            + 0.03 * rain_boost
        )
        return round(min(score, 1.0), 3)

    def forecast_wait_minutes(self, zone: ZoneInput, congestion_score: float) -> float:
        raw_wait = 1.5 + congestion_score * 8.5 + max(0, 30 - zone.avg_speed_kmph) * 0.08
        return round(raw_wait, 2)


class SignalOptimizer:
    def recommend_green_time(self, zone: ZoneInput, congestion_score: float) -> int:
        base_seconds = 35
        added_for_congestion = int(congestion_score * 45)
        emergency_bonus = zone.emergency_vehicle_count * 15
        bus_bonus = min(zone.bus_count * 2, 10)
        safety_reduction = 8 if zone.pedestrian_density > 0.8 else 0

        green_time = base_seconds + added_for_congestion + emergency_bonus + bus_bonus - safety_reduction
        return max(20, min(green_time, 120))

    def fairness_penalty(self, last_green_times: List[int]) -> float:
        if not last_green_times:
            return 0.0
        mean_value = sum(last_green_times) / len(last_green_times)
        variance = sum((value - mean_value) ** 2 for value in last_green_times) / len(last_green_times)
        return round(math.sqrt(variance), 2)


class ZoneCoordinator:
    def suggest_zone_actions(self, zones: List[ZoneInput]) -> Dict[str, Dict[str, object]]:
        predictor = HybridCongestionPredictor()
        optimizer = SignalOptimizer()
        results: Dict[str, Dict[str, object]] = {}

        scores = {zone.name: predictor.predict_congestion_score(zone) for zone in zones}
        average_score = sum(scores.values()) / len(scores)

        for zone in zones:
            score = scores[zone.name]
            wait_time = predictor.forecast_wait_minutes(zone, score)
            green_time = optimizer.recommend_green_time(zone, score)
            actions: List[str] = []

            if zone.emergency_vehicle_count > 0:
                actions.append('Activate emergency green corridor')
            if score > 0.72:
                actions.append('Reroute vehicles to nearby lower-load zones')
            if zone.bus_count >= 4:
                actions.append('Enable public transport priority window')
            if zone.pedestrian_density > 0.8:
                actions.append('Switch to pedestrian safety mode')
            if zone.incident_score > 0.65:
                actions.append('Dispatch incident alert to control room')
            if score > average_score + 0.15:
                actions.append('Trigger inter-zone load balancing')
            if not actions:
                actions.append('Keep adaptive monitoring mode')

            results[zone.name] = {
                'congestion_score': score,
                'forecast_wait_min': wait_time,
                'recommended_green_sec': green_time,
                'actions': actions,
            }

        return results


def demo() -> None:
    zones = [
        ZoneInput('Zone 1 - Residential', 58, 29, 0, 2, 0.60, 0.15, 0.10, 0.75),
        ZoneInput('Zone 2 - Hospital/School', 76, 23, 1, 3, 0.92, 0.28, 0.15, 0.85),
        ZoneInput('Zone 3 - Market', 118, 16, 0, 5, 0.50, 0.74, 0.05, 1.00),
        ZoneInput('Zone 4 - IT Corridor', 89, 21, 0, 4, 0.35, 0.22, 0.12, 0.95),
    ]

    coordinator = ZoneCoordinator()
    plan = coordinator.suggest_zone_actions(zones)

    print('SMART TRAFFIC DECISION PLAN')
    print('-' * 60)
    for zone_name, data in plan.items():
        print(zone_name)
        print(f"  Congestion score      : {data['congestion_score']}")
        print(f"  Forecast wait (min)   : {data['forecast_wait_min']}")
        print(f"  Green time (seconds)  : {data['recommended_green_sec']}")
        print(f"  Recommended actions   : {', '.join(data['actions'])}")
        print('-' * 60)


if __name__ == '__main__':
    demo()
