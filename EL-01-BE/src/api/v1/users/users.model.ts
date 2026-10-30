import bun from "bun";
import mongoose from "mongoose";
import { z } from "zod";

enum TypeAccount {
        SPADMIN = "SPADMIN",
        ADMIN = "ADMIN",
        TUTOR = "TUTOR",
        STUDENT = "STUDENT",
}

enum ActivateStatus {
        ACTIVE = "ACTIVE",
        INACTIVE = "INACTIVE",
}

enum Subject {
        MATH = "MATH",
        PHYSICS = "PHYSICS",
        CHEMISTRY = "CHEMISTRY",
        BIOLOGY = "BIOLOGY",
        LITERATURE = "LITERATURE",
        HISTORY = "HISTORY",
        GEOGRAPHY = "GEOGRAPHY",
        ENGLISH = "ENGLISH",
        IT = "IT",
        ART = "ART",
        MATH_THINKING = "MATH_THINKING",
        OTHER = "OTHER",
}

enum Field {
        GENERAL = "GENERAL",
        FOREIGN_LANGUAGE = "FOREIGN_LANGUAGE",
        PROGRAMMING = "PROGRAMMING",
        DESIGN = "DESIGN",
        UNIVERSITY_PREPARATION = "UNIVERSITY_PREPARATION",
}

enum StudentLevel {
        PRIMARY_SCHOOL = "PRIMARY_SCHOOL",
        MIDDLE_SCHOOL = "MIDDLE_SCHOOL",
        HIGH_SCHOOL = "HIGH_SCHOOL",
}

enum TeacherLevel {
        HIGH_SCHOOL = "HIGH_SCHOOL",
        TRUNCATED_COLLEGE = "TRUNCATED_COLLEGE",
        COLLEGE = "COLLEGE",
        BACHELOR = "BACHELOR",
        MASTER = "MASTER",
        DOCTOR = "DOCTOR",
}

enum Experience {
        STUDENT = "STUDENT",
        TEACHER = "TEACHER",
        SUPPORT_TEACHER_CENTER = "SUPPORT_TEACHER_CENTER",
        PRIMARY_SCHOOL_TEACHER = "PRIMARY_SCHOOL_TEACHER",
        MIDDLE_SCHOOL_TEACHER = "MIDDLE_SCHOOL_TEACHER",
        HIGH_SCHOOL_TEACHER = "HIGH_SCHOOL_TEACHER",
        TEACHER_CENTER = "TEACHER_CENTER",
        INTERNATIONAL_SCHOOL_TEACHER = "INTERNATIONAL_SCHOOL_TEACHER",
        FOREIGN_TEACHER = "FOREIGN_TEACHER",
        COLLEGE_TEACHER = "COLLEGE_TEACHER",
        UNIVERSITY_TEACHER = "UNIVERSITY_TEACHER",
        INTERNATIONAL_UNIVERSITY_TEACHER = "INTERNATIONAL_UNIVERSITY_TEACHER",
        FOREIGN_UNIVERSITY_TEACHER = "FOREIGN_UNIVERSITY_TEACHER",
}

enum Schedule {
        MONDAY = "MONDAY",
        TUESDAY = "TUESDAY",
        WEDNESDAY = "WEDNESDAY",
        THURSDAY = "THURSDAY",
        FRIDAY = "FRIDAY",
        SATURDAY = "SATURDAY",
        SUNDAY = "SUNDAY",
}

enum Sex {
        MALE = "MALE",
        FEMALE = "FEMALE",
        OTHER = "OTHER",
}

// Zero-Trust Authentication enums
enum MFAMethod {
        TOTP = "TOTP",
        SMS = "SMS",
        EMAIL = "EMAIL",
        BACKUP_CODES = "BACKUP_CODES",
}

enum SecurityEventType {
        LOGIN_SUCCESS = "LOGIN_SUCCESS",
        LOGIN_FAILURE = "LOGIN_FAILURE",
        LOGOUT = "LOGOUT",
        PASSWORD_CHANGE = "PASSWORD_CHANGE",
        MFA_ENABLED = "MFA_ENABLED",
        MFA_DISABLED = "MFA_DISABLED",
        SUSPICIOUS_ACTIVITY = "SUSPICIOUS_ACTIVITY",
        ACCOUNT_LOCKED = "ACCOUNT_LOCKED",
        ACCOUNT_UNLOCKED = "ACCOUNT_UNLOCKED",
        DEVICE_ADDED = "DEVICE_ADDED",
        DEVICE_REMOVED = "DEVICE_REMOVED",
        LOCATION_CHANGE = "LOCATION_CHANGE",
        PERMISSION_CHANGE = "PERMISSION_CHANGE",
}

enum RiskLevel {
        LOW = "LOW",
        MEDIUM = "MEDIUM",
        HIGH = "HIGH",
        CRITICAL = "CRITICAL",
}

enum AccountStatus {
        ACTIVE = "ACTIVE",
        SUSPENDED = "SUSPENDED",
        LOCKED = "LOCKED",
        PENDING_VERIFICATION = "PENDING_VERIFICATION",
}

interface SecurityEvent {
        type: SecurityEventType;
        timestamp: Date;
        ipAddress: string;
        userAgent: string;
        location?: {
                country?: string;
                city?: string;
                coordinates?: [number, number];
        };
        riskScore: number;
        metadata?: Record<string, any>;
}

interface DeviceFingerprint {
        deviceId: string;
        name: string;
        type: string;
        browser: string;
        os: string;
        lastUsed: Date;
        isTrusted: boolean;
        riskScore: number;
        location?: {
                country?: string;
                city?: string;
                coordinates?: [number, number];
        };
}

interface MFASetup {
        method: MFAMethod;
        secret?: string;
        backupCodes?: string[];
        isEnabled: boolean;
        lastUsed?: Date;
        phoneNumber?: string;
        email?: string;
}

interface UserDocument extends mongoose.Document {
        name: string;
        email: string;
        password: string;
        comparePassword(candidatePassword: string): Promise<boolean>;
        typeAccount: TypeAccount;
        phone: string;
        lastLogin: Date;
        activateStatus: ActivateStatus;

        // Zero-Trust Authentication fields
        accountStatus: AccountStatus;
        mfaSetup: MFASetup;
        securityEvents: SecurityEvent[];
        trustedDevices: DeviceFingerprint[];
        failedLoginAttempts: number;
        lastFailedLogin?: Date;
        accountLockedUntil?: Date;
        riskScore: number;
        lastRiskAssessment: Date;
        suspiciousActivityFlags: string[];

        // Tutor-specific fields
        tuition?: number;
        maxStudent?: number;
        subject?: Subject[];
        field?: Field;
        studentLevel?: StudentLevel;
        teacherLevel?: TeacherLevel;
        experience?: Experience;
        schedule?: Schedule[];
        time?: string;
        age?: number;
        sex?: Sex;

        // Admin/SPADMIN specific fields
        permissions?: string[];

        // Google OAuth fields
        googleId?: string;
        googleProfile?: {
                id: string;
                displayName: string;
                emails: Array<{ value: string; verified: boolean }>;
                photos: Array<{ value: string }>;
        };
        authProvider: "local" | "google";

        // Zero-Trust methods
        isMFAEnabled(): boolean;
        isAccountLocked(): boolean;
        incrementFailedLoginAttempts(): Promise<void>;
        resetFailedLoginAttempts(): Promise<void>;
        addSecurityEvent(
                event: Omit<SecurityEvent, "timestamp">,
        ): Promise<void>;
        updateRiskScore(score: number): Promise<void>;
        lockAccount(durationMinutes: number): Promise<void>;
        unlockAccount(): Promise<void>;
}

const userSchema = new mongoose.Schema<UserDocument>(
        {
                name: { type: String, required: true },
                email: { type: String, required: true, unique: true },
                password: { type: String, required: true },
                typeAccount: {
                        type: String,
                        required: true,
                        enum: Object.values(TypeAccount),
                        default: TypeAccount.STUDENT,
                },
                activateStatus: {
                        type: String,
                        required: true,
                        enum: Object.values(ActivateStatus),
                        default: ActivateStatus.ACTIVE,
                },
                phone: {
                        type: String,
                        required: false,
                        unique: true,
                        sparse: true,
                },
                lastLogin: { type: Date, default: new Date() },
                // Tutor-specific fields (only for TUTOR type)
                tuition: {
                        type: Number,
                        required: false,
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: number,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Tuition is required for tutors",
                        },
                },
                maxStudent: {
                        type: Number,
                        required: false,
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: number,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Max student is required for tutors",
                        },
                },
                subject: {
                        type: [String],
                        required: false,
                        enum: Object.values(Subject),
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: Subject[],
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                (value && value.length > 0)
                                        );
                                },
                                message: "Subject is required for tutors",
                        },
                },
                field: {
                        type: String,
                        required: false,
                        enum: Object.values(Field),
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: Field,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Field is required for tutors",
                        },
                },
                studentLevel: {
                        type: String,
                        required: false,
                        enum: Object.values(StudentLevel),
                },
                teacherLevel: {
                        type: String,
                        required: false,
                        enum: Object.values(TeacherLevel),
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: TeacherLevel,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Teacher level is required for tutors",
                        },
                },
                experience: {
                        type: String,
                        required: false,
                        enum: Object.values(Experience),
                },
                schedule: {
                        type: [String],
                        required: false,
                        enum: Object.values(Schedule),
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: Schedule[],
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                (value && value.length > 0)
                                        );
                                },
                                message: "Schedule is required for tutors",
                        },
                },
                time: {
                        type: String,
                        required: false,
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: string,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Time is required for tutors",
                        },
                },
                age: {
                        type: Number,
                        required: false,
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: number,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Age is required for tutors",
                        },
                },
                sex: {
                        type: String,
                        required: false,
                        enum: Object.values(Sex),
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: Sex,
                                ) {
                                        return (
                                                this.typeAccount !==
                                                        TypeAccount.TUTOR ||
                                                value !== undefined
                                        );
                                },
                                message: "Sex is required for tutors",
                        },
                },
                // Admin/SPADMIN specific fields
                permissions: {
                        type: [String],
                        required: false,
                        validate: {
                                validator: function (
                                        this: UserDocument,
                                        value: string[],
                                ) {
                                        if (
                                                this.typeAccount ===
                                                TypeAccount.SPADMIN
                                        ) {
                                                return true; // SPADMIN has all permissions
                                        }
                                        if (
                                                this.typeAccount ===
                                                TypeAccount.ADMIN
                                        ) {
                                                return (
                                                        value &&
                                                        value.length > 0
                                                ); // ADMIN needs specific permissions
                                        }
                                        return true; // Other types don't need permissions
                                },
                                message: "Permissions are required for admin accounts",
                        },
                },
                // Google OAuth fields
                googleId: { type: String, sparse: true },
                googleProfile: {
                        id: String,
                        displayName: String,
                        emails: [
                                {
                                        value: String,
                                        verified: Boolean,
                                },
                        ],
                        photos: [
                                {
                                        value: String,
                                },
                        ],
                },
                authProvider: {
                        type: String,
                        enum: ["local", "google"],
                        default: "local",
                },

                // Zero-Trust Authentication fields
                accountStatus: {
                        type: String,
                        enum: Object.values(AccountStatus),
                        default: AccountStatus.ACTIVE,
                },
                mfaSetup: {
                        method: {
                                type: String,
                                enum: Object.values(MFAMethod),
                                default: MFAMethod.TOTP,
                        },
                        secret: String,
                        backupCodes: [String],
                        isEnabled: {
                                type: Boolean,
                                default: false,
                        },
                        lastUsed: Date,
                        phoneNumber: String,
                        email: String,
                },
                securityEvents: [
                        {
                                type: {
                                        type: String,
                                        enum: Object.values(SecurityEventType),
                                        required: true,
                                },
                                timestamp: {
                                        type: Date,
                                        default: Date.now,
                                },
                                ipAddress: {
                                        type: String,
                                        required: true,
                                },
                                userAgent: {
                                        type: String,
                                        required: true,
                                },
                                location: {
                                        country: String,
                                        city: String,
                                        coordinates: [Number],
                                },
                                riskScore: {
                                        type: Number,
                                        default: 0,
                                },
                                metadata: mongoose.Schema.Types.Mixed,
                        },
                ],
                trustedDevices: [
                        {
                                deviceId: {
                                        type: String,
                                        required: true,
                                },
                                name: String,
                                type: String,
                                browser: String,
                                os: String,
                                lastUsed: {
                                        type: Date,
                                        default: Date.now,
                                },
                                isTrusted: {
                                        type: Boolean,
                                        default: false,
                                },
                                riskScore: {
                                        type: Number,
                                        default: 0,
                                },
                                location: {
                                        country: String,
                                        city: String,
                                        coordinates: [Number],
                                },
                        },
                ],
                failedLoginAttempts: {
                        type: Number,
                        default: 0,
                },
                lastFailedLogin: Date,
                accountLockedUntil: Date,
                riskScore: {
                        type: Number,
                        default: 0,
                },
                lastRiskAssessment: {
                        type: Date,
                        default: Date.now,
                        index: true,
                },
                suspiciousActivityFlags: [String],
        },
        {
                timestamps: true,
        },
);

userSchema.pre("save", async function (next) {
        const user = this as UserDocument;
        if (!user.isModified("password")) return next();
        try {
                user.password = await Bun.password.hash(user.password);
                next();
        } catch (err) {
                next(err as Error);
        }
});

userSchema.methods.comparePassword = async function (
        candidatePassword: string,
) {
        return await bun.password.verify(candidatePassword, this.password);
};

// Zero-Trust Authentication methods
userSchema.methods.isMFAEnabled = function () {
        return this.mfaSetup?.isEnabled || false;
};

userSchema.methods.isAccountLocked = function () {
        if (this.accountStatus === AccountStatus.LOCKED) return true;
        if (this.accountLockedUntil && this.accountLockedUntil > new Date())
                return true;
        return false;
};

userSchema.methods.incrementFailedLoginAttempts = async function () {
        this.failedLoginAttempts += 1;
        this.lastFailedLogin = new Date();

        if (this.failedLoginAttempts >= 5) {
                await this.lockAccount(30);
        }

        await this.save();
};

userSchema.methods.resetFailedLoginAttempts = async function () {
        this.failedLoginAttempts = 0;
        this.lastFailedLogin = undefined;
        await this.save();
};

userSchema.methods.addSecurityEvent = async function (
        event: Omit<SecurityEvent, "timestamp">,
) {
        this.securityEvents.push({
                ...event,
                timestamp: new Date(),
        });

        // Keep only last 100 security events
        if (this.securityEvents.length > 100) {
                this.securityEvents = this.securityEvents.slice(-100);
        }

        await this.save();
};

userSchema.methods.updateRiskScore = async function (score: number) {
        this.riskScore = Math.max(0, Math.min(100, score));
        this.lastRiskAssessment = new Date();
        await this.save();
};

userSchema.methods.lockAccount = async function (durationMinutes: number) {
        this.accountStatus = AccountStatus.LOCKED;
        this.accountLockedUntil = new Date(
                Date.now() + durationMinutes * 60 * 1000,
        );
        await this.save();
};

userSchema.methods.unlockAccount = async function () {
        this.accountStatus = AccountStatus.ACTIVE;
        this.accountLockedUntil = undefined;
        this.failedLoginAttempts = 0;
        await this.save();
};

const User = mongoose.model<UserDocument>("User", userSchema);

export const getAdminCount = async () => {
        return await User.countDocuments({ typeAccount: TypeAccount.ADMIN });
};

export const isAdminLimitReached = async () => {
        const adminCount = await getAdminCount();
        return adminCount >= 5; // Limit to 5 admins
};

const userRegisterSchema = z.object({
        name: z.string().min(3).max(50),
        email: z.email(),
        password: z.string().min(8),
        typeAccount: z.enum([TypeAccount.STUDENT]),
        phone: z.string().min(10).max(12).optional(),
        lastLogin: z
                .date()
                .optional()
                .default(() => new Date()),
});

// Schema for admin creating users (minimal info)
const adminCreateUserSchema = z
        .object({
                name: z.string().min(3).max(50),
                email: z.email(),
                password: z.string().min(8),
                typeAccount: z.enum([
                        TypeAccount.STUDENT,
                        TypeAccount.ADMIN,
                        TypeAccount.TUTOR,
                        TypeAccount.SPADMIN,
                ]),
                phone: z.string().min(10).max(11).optional(),
                lastLogin: z
                        .date()
                        .optional()
                        .default(() => new Date()),
                activateStatus: z
                        .enum(ActivateStatus)
                        .optional()
                        .default(ActivateStatus.ACTIVE),
                // Tutor-specific fields
                tuition: z.number().optional(),
                maxStudent: z.number().optional(),
                subject: z.array(z.enum(Object.values(Subject))).optional(),
                field: z.enum(Object.values(Field)).optional(),
                teacherLevel: z.enum(Object.values(TeacherLevel)).optional(),
                schedule: z.array(z.enum(Object.values(Schedule))).optional(),
                age: z.number().optional(),
                sex: z.enum(Object.values(Sex)).optional(),
                // Admin-specific fields
                permissions: z.array(z.string()).optional(),
        })
        .refine(
                (data) => {
                        // If creating a tutor, require tutor-specific fields
                        if (data.typeAccount === TypeAccount.TUTOR) {
                                return (
                                        data.tuition !== undefined &&
                                        data.maxStudent !== undefined &&
                                        data.subject !== undefined &&
                                        data.subject.length > 0 &&
                                        data.field !== undefined &&
                                        data.teacherLevel !== undefined &&
                                        data.schedule !== undefined &&
                                        data.schedule.length > 0 &&
                                        data.age !== undefined &&
                                        data.sex !== undefined
                                );
                        }
                        // If creating an admin, require permissions
                        if (data.typeAccount === TypeAccount.ADMIN) {
                                return (
                                        data.permissions !== undefined &&
                                        data.permissions.length > 0
                                );
                        }
                        // SPADMIN doesn't need additional validation
                        if (data.typeAccount === TypeAccount.SPADMIN) {
                                return true;
                        }
                        return true;
                },
                {
                        message: "Required fields missing for the specified user type",
                        path: ["typeAccount"],
                },
        );

// Schema for updating users
const userUpdateSchema = z.object({
        name: z.string().min(3).max(50).optional(),
        phone: z.string().min(10).max(11).optional(),
        activateStatus: z.enum(ActivateStatus).optional(),
        // Tutor-specific fields
        tuition: z.number().optional(),
        maxStudent: z.number().optional(),
        subject: z.array(z.enum(Object.values(Subject))).optional(),
        field: z.enum(Object.values(Field)).optional(),
        teacherLevel: z.enum(Object.values(TeacherLevel)).optional(),
        schedule: z.array(z.enum(Object.values(Schedule))).optional(),
        age: z.number().optional(),
        sex: z.enum(Object.values(Sex)).optional(),
        // Admin-specific fields
        permissions: z.array(z.string()).optional(),
});

export {
        User,
        userRegisterSchema,
        adminCreateUserSchema,
        userUpdateSchema,
        type UserDocument,
        TypeAccount as Role,
        Sex,
        MFAMethod,
        SecurityEventType,
        RiskLevel,
        AccountStatus,
        type SecurityEvent,
        type DeviceFingerprint,
        type MFASetup,
};
