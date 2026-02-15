export type ConfidenceLevel = 'low' | 'medium' | 'high';
export type RiskLevel = 'safe' | 'moderate' | 'high' | 'critical';

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface FoodEntry {
  id: string;
  timestamp: number;
  dateStr: string; // YYYY-MM-DD for easier grouping
  originalInput: string;
  foodName: string;
  copperAmount: number; // in mg
  calories: number; // in kcal (NEW)
  confidence: ConfidenceLevel;
  reasoning: string;
  isManualOverride: boolean;
  riskLevel: RiskLevel; // NEW: Track the risk at time of logging
}

export interface DailySummary {
  dateStr: string;
  totalCopper: number;
  totalCalories: number;
  entries: FoodEntry[];
}

export interface UserSettings {
  dailyLimit: number; // Copper limit
  calorieLimit: number; // Calorie limit
  showDisclaimer: boolean;
}

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  instructions: string;
  waitMinutesBeforeFood: number; // How long to wait AFTER taking med before eating
  waitMinutesAfterFood: number;  // How long to wait AFTER eating before taking med
}

export interface MedicationLog {
  id: string;
  medicationId: string;
  medicationName: string; // Snapshot in case med is deleted
  timestamp: number;
  waitMinutesBeforeFood: number; // Snapshot used for timer calculation
}

export type ViewState = 'dashboard' | 'history' | 'settings' | 'add' | 'medication';
export type DisplayMode = 'copper' | 'calories'; // NEW: To toggle UI