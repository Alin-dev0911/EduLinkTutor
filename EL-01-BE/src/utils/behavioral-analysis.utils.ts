import {
        type DeviceFingerprint,
        type SecurityEvent,
        SecurityEventType,
} from "../api/v1/users/users.model";

export interface BehavioralPattern {
        type: string;
        severity: "low" | "medium" | "high" | "critical";
        description: string;
        riskScore: number;
        metadata?: Record<string, any>;
}

export interface RiskAssessment {
        overallScore: number;
        patterns: BehavioralPattern[];
        recommendations: string[];
        threatLevel: "low" | "medium" | "high" | "critical";
}

/**
 * Analyze user behavior for suspicious patterns
 * @param events - Array of security events
 * @param devices - Array of trusted devices
 * @returns Risk assessment with patterns and recommendations
 */
export const analyzeBehavior = (
        events: SecurityEvent[],
        devices: DeviceFingerprint[],
): RiskAssessment => {
        const patterns: BehavioralPattern[] = [];
        let totalRiskScore = 0;

        // Analyze login patterns
        const loginPatterns = analyzeLoginPatterns(events);
        patterns.push(...loginPatterns);
        totalRiskScore += loginPatterns.reduce(
                (sum, p) => sum + p.riskScore,
                0,
        );

        // Analyze location patterns
        const locationPatterns = analyzeLocationPatterns(events);
        patterns.push(...locationPatterns);
        totalRiskScore += locationPatterns.reduce(
                (sum, p) => sum + p.riskScore,
                0,
        );

        // Analyze device patterns
        const devicePatterns = analyzeDevicePatterns(events, devices);
        patterns.push(...devicePatterns);
        totalRiskScore += devicePatterns.reduce(
                (sum, p) => sum + p.riskScore,
                0,
        );

        // Analyze time patterns
        const timePatterns = analyzeTimePatterns(events);
        patterns.push(...timePatterns);
        totalRiskScore += timePatterns.reduce((sum, p) => sum + p.riskScore, 0);

        // Analyze frequency patterns
        const frequencyPatterns = analyzeFrequencyPatterns(events);
        patterns.push(...frequencyPatterns);
        totalRiskScore += frequencyPatterns.reduce(
                (sum, p) => sum + p.riskScore,
                0,
        );

        // Calculate overall risk score (0-100)
        const overallScore = Math.min(100, Math.max(0, totalRiskScore));

        // Determine threat level
        const threatLevel = determineThreatLevel(overallScore);

        // Generate recommendations
        const recommendations = generateRecommendations(patterns, threatLevel);

        return {
                overallScore,
                patterns,
                recommendations,
                threatLevel,
        };
};

/**
 * Analyze login patterns for suspicious activity
 */
const analyzeLoginPatterns = (events: SecurityEvent[]): BehavioralPattern[] => {
        const patterns: BehavioralPattern[] = [];
        const loginEvents = events.filter(
                (e) =>
                        e.type === SecurityEventType.LOGIN_SUCCESS ||
                        e.type === SecurityEventType.LOGIN_FAILURE,
        );

        if (loginEvents.length === 0) return patterns;

        // Check for brute force attempts
        const recentFailures = loginEvents.filter(
                (e) =>
                        e.type === SecurityEventType.LOGIN_FAILURE &&
                        Date.now() - e.timestamp.getTime() < 5 * 60 * 1000, // 5 minutes
        );

        if (recentFailures.length >= 5) {
                patterns.push({
                        type: "brute_force_attempt",
                        severity: "high",
                        description: `Multiple failed login attempts (${recentFailures.length}) in a short time period`,
                        riskScore: 25,
                        metadata: {
                                failureCount: recentFailures.length,
                                timeWindow: "5 minutes",
                        },
                });
        }

        // Check for credential stuffing
        const uniqueIPs = new Set(recentFailures.map((e) => e.ipAddress));
        if (uniqueIPs.size >= 3 && recentFailures.length >= 10) {
                patterns.push({
                        type: "credential_stuffing",
                        severity: "critical",
                        description:
                                "Multiple failed login attempts from different IP addresses",
                        riskScore: 40,
                        metadata: {
                                uniqueIPs: uniqueIPs.size,
                                totalFailures: recentFailures.length,
                        },
                });
        }

        return patterns;
};

/**
 * Analyze location patterns for suspicious activity
 */
const analyzeLocationPatterns = (
        events: SecurityEvent[],
): BehavioralPattern[] => {
        const patterns: BehavioralPattern[] = [];
        const recentEvents = events.filter(
                (e) => Date.now() - e.timestamp.getTime() < 24 * 60 * 60 * 1000, // 24 hours
        );

        if (recentEvents.length < 2) return patterns;

        const locations = recentEvents
                .filter((e) => e.location?.country)
                .map((e) => e.location!.country!);

        const uniqueCountries = new Set(locations);

        // Check for impossible travel
        if (uniqueCountries.size >= 3 && locations.length >= 5) {
                patterns.push({
                        type: "impossible_travel",
                        severity: "high",
                        description:
                                "Activity detected from multiple countries in a short time period",
                        riskScore: 30,
                        metadata: {
                                countries: Array.from(uniqueCountries),
                                eventCount: locations.length,
                        },
                });
        }

        // Check for unusual location
        const commonLocations = getCommonLocations(events);
        const unusualLocations = locations.filter(
                (loc) => !commonLocations.includes(loc),
        );

        if (unusualLocations.length > 0) {
                patterns.push({
                        type: "unusual_location",
                        severity: "medium",
                        description: "Activity detected from unusual locations",
                        riskScore: 15,
                        metadata: { unusualLocations, commonLocations },
                });
        }

        return patterns;
};

/**
 * Analyze device patterns for suspicious activity
 */
const analyzeDevicePatterns = (
        events: SecurityEvent[],
        devices: DeviceFingerprint[],
): BehavioralPattern[] => {
        const patterns: BehavioralPattern[] = [];
        const recentEvents = events.filter(
                (e) => Date.now() - e.timestamp.getTime() < 24 * 60 * 60 * 1000, // 24 hours
        );

        if (recentEvents.length === 0) return patterns;

        // Check for new device usage
        const trustedDeviceIds = devices.map((d) => d.deviceId);
        const newDeviceEvents = recentEvents.filter(
                (e) =>
                        e.metadata?.deviceId &&
                        !trustedDeviceIds.includes(e.metadata.deviceId),
        );

        if (newDeviceEvents.length > 0) {
                patterns.push({
                        type: "new_device_detected",
                        severity: "medium",
                        description:
                                "Activity detected from new/untrusted devices",
                        riskScore: 20,
                        metadata: { newDeviceCount: newDeviceEvents.length },
                });
        }

        // Check for device risk scores
        const highRiskDevices = devices.filter((d) => d.riskScore > 70);
        if (highRiskDevices.length > 0) {
                patterns.push({
                        type: "high_risk_device",
                        severity: "high",
                        description: "Activity detected from high-risk devices",
                        riskScore: 25,
                        metadata: {
                                highRiskDeviceCount: highRiskDevices.length,
                        },
                });
        }

        return patterns;
};

/**
 * Analyze time patterns for suspicious activity
 */
const analyzeTimePatterns = (events: SecurityEvent[]): BehavioralPattern[] => {
        const patterns: BehavioralPattern[] = [];
        const recentEvents = events.filter(
                (e) =>
                        Date.now() - e.timestamp.getTime() <
                        7 * 24 * 60 * 60 * 1000, // 7 days
        );

        if (recentEvents.length < 5) return patterns;

        // Check for unusual time activity
        const hourDistribution = new Array(24).fill(0);
        recentEvents.forEach((event) => {
                const hour = event.timestamp.getHours();
                hourDistribution[hour]++;
        });

        // Check for activity during unusual hours (e.g., 2 AM - 5 AM)
        const unusualHourActivity = hourDistribution
                .slice(2, 6)
                .reduce((sum, count) => sum + count, 0);
        if (unusualHourActivity > recentEvents.length * 0.3) {
                patterns.push({
                        type: "unusual_hour_activity",
                        severity: "medium",
                        description:
                                "Significant activity detected during unusual hours",
                        riskScore: 15,
                        metadata: {
                                unusualHourCount: unusualHourActivity,
                                totalEvents: recentEvents.length,
                        },
                });
        }

        return patterns;
};

/**
 * Analyze frequency patterns for suspicious activity
 */
const analyzeFrequencyPatterns = (
        events: SecurityEvent[],
): BehavioralPattern[] => {
        const patterns: BehavioralPattern[] = [];
        const recentEvents = events.filter(
                (e) => Date.now() - e.timestamp.getTime() < 24 * 60 * 60 * 1000, // 24 hours
        );

        if (recentEvents.length === 0) return patterns;

        // Check for unusually high activity
        const averageDailyEvents = getAverageDailyEvents(events);
        if (recentEvents.length > averageDailyEvents * 2) {
                patterns.push({
                        type: "unusually_high_activity",
                        severity: "medium",
                        description:
                                "Activity level significantly higher than usual",
                        riskScore: 20,
                        metadata: {
                                currentActivity: recentEvents.length,
                                averageActivity: averageDailyEvents,
                        },
                });
        }

        // Check for rapid successive events
        const rapidEvents = detectRapidSuccession(recentEvents);
        if (rapidEvents.length > 0) {
                patterns.push({
                        type: "rapid_succession_events",
                        severity: "high",
                        description:
                                "Multiple events occurring in rapid succession",
                        riskScore: 25,
                        metadata: { rapidEventCount: rapidEvents.length },
                });
        }

        return patterns;
};

/**
 * Determine threat level based on risk score
 */
const determineThreatLevel = (
        score: number,
): "low" | "medium" | "high" | "critical" => {
        if (score >= 80) return "critical";
        if (score >= 60) return "high";
        if (score >= 30) return "medium";
        return "low";
};

/**
 * Generate security recommendations based on patterns and threat level
 */
const generateRecommendations = (
        patterns: BehavioralPattern[],
        threatLevel: string,
): string[] => {
        const recommendations: string[] = [];

        if (threatLevel === "critical") {
                recommendations.push(
                        "Immediate account suspension recommended",
                );
                recommendations.push(
                        "Contact user immediately for verification",
                );
                recommendations.push("Review all recent account activity");
        }

        if (threatLevel === "high") {
                recommendations.push(
                        "Enable additional authentication factors",
                );
                recommendations.push("Review and update security settings");
                recommendations.push("Monitor account activity closely");
        }

        if (patterns.some((p) => p.type === "brute_force_attempt")) {
                recommendations.push(
                        "Implement rate limiting for login attempts",
                );
                recommendations.push("Consider temporary account lockout");
        }

        if (patterns.some((p) => p.type === "impossible_travel")) {
                recommendations.push(
                        "Require additional verification for location changes",
                );
                recommendations.push("Review recent login locations");
        }

        if (patterns.some((p) => p.type === "new_device_detected")) {
                recommendations.push("Require device verification");
                recommendations.push("Send notification for new device login");
        }

        return recommendations;
};

/**
 * Get common locations from user's history
 */
const getCommonLocations = (events: SecurityEvent[]): string[] => {
        const locationCounts: Record<string, number> = {};
        events.forEach((event) => {
                if (event.location?.country) {
                        locationCounts[event.location.country] =
                                (locationCounts[event.location.country] || 0) +
                                1;
                }
        });

        return Object.entries(locationCounts)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 3)
                .map(([country]) => country);
};

/**
 * Calculate average daily events
 */
const getAverageDailyEvents = (events: SecurityEvent[]): number => {
        if (events.length === 0) return 0;

        const oldestEvent = events.reduce((oldest, current) =>
                current.timestamp < oldest.timestamp ? current : oldest,
        );

        const daysDiff =
                (Date.now() - oldestEvent.timestamp.getTime()) /
                (24 * 60 * 60 * 1000);
        return Math.ceil(events.length / Math.max(1, daysDiff));
};

/**
 * Detect events occurring in rapid succession
 */
const detectRapidSuccession = (events: SecurityEvent[]): SecurityEvent[] => {
        const rapidEvents: SecurityEvent[] = [];
        const sortedEvents = events.sort(
                (a, b) => a.timestamp.getTime() - b.timestamp.getTime(),
        );

        for (let i = 1; i < sortedEvents.length; i++) {
                const timeDiff =
                        sortedEvents[i].timestamp.getTime() -
                        sortedEvents[i - 1].timestamp.getTime();
                if (timeDiff < 1000) {
                        // Less than 1 second
                        rapidEvents.push(sortedEvents[i - 1], sortedEvents[i]);
                }
        }

        return rapidEvents;
};
