export interface Nurse {
  id: string;
  name: string;
  email: string;
  phone: string;
  homeAddress: string;
  homeLatitude: number;
  homeLongitude: number;
  isFullTime: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Visit {
  id: string;
  patientId: string; // HIPAA compliant patient identifier
  patientAddress: string;
  patientLatitude: number;
  patientLongitude: number;
  visitDate: Date;
  visitTime: string;
  recommendedTime?: string; // Optional recommended time from user
  visitType: 'new-admit' | 'revisit' | 'roc' | 'recert';
  isNewAdmit: boolean;
  points: number; // 4 for new admit, 1 for revisit, 4 for ROC, 3 for recert
  assignedNurseId?: string | null;
  status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Schedule {
  id: string;
  nurseId: string;
  date: Date;
  isAvailable: boolean;
  startTime?: string;
  endTime?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Point {
  id: string;
  nurseId: string;
  visitId: string;
  points: number;
  date: Date;
  createdAt: Date;
}

export interface RouteOptimization {
  nurseId: string;
  date: Date;
  visits: Visit[];
  optimizedRoute: {
    visitId: string;
    order: number;
    estimatedTime: number;
    distance: number;
    location?: string;
    coordinates?: [number, number];
  }[];
  totalDistance: number;
  totalTime: number;
  routeGeometry?: {
    type: 'Feature';
    geometry: {
      type: 'LineString';
      coordinates: [number, number][];
    };
    properties: Record<string, unknown>;
  };
  geometry?: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export interface NurseRecommendation {
  nurseId: string;
  nurse: Nurse;
  score: number;
  reasons: string[];
  estimatedDistance: number;
  currentPoints: number;
  weeklyPoints: number;
  dailyPoints: number;
}

export interface SchedulingConstraints {
  maxDailyPoints: number;
  minWeeklyPoints: number;
  maxDailyPointsFullTime: number;
  minWeeklyPointsFullTime: number;
}

export interface OptimizedRoute {
  nurseId: string;
  nurseName: string;
  optimizedVisits: Visit[];
  totalDistance: number;
  totalDuration: number;
  geometry: unknown | null;
  completeRoute: Array<{
    type: 'home-start' | 'visit' | 'home-end';
    visit?: Visit;
    location: string;
    coordinates: [number, number];
    estimatedTime: number;
    distance: number;
  }>;
  legs: Array<{
    duration: number;
    distance: number;
  }>;
}
