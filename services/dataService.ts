import { FoodEntry, UserSettings, Medication, MedicationLog } from '../types';
import { supabase } from './supabase';
import { copperService } from './copperService';

const DEFAULT_LIMIT = 1.0;
const DEFAULT_CALORIE_LIMIT = 2000;

export const dataService = {
  // --- Food Entries ---
  async getEntries(userId: string): Promise<FoodEntry[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('food_entries')
        .select('*')
        .eq('user_id', userId);
      
      if (error) {
        console.error("Supabase Fetch Entries Error:", error);
        if (error.code === '42P01') {
           console.error("Missing table 'food_entries'. Please run the SQL schema.");
        }
        throw error;
      }

      return (data || []).map((row: any) => {
        // Fallback: If risk_level is missing from DB (due to partial schema update), recalculate it.
        let riskLevel = row.risk_level;
        if (!riskLevel) {
          riskLevel = copperService.getBasicRiskLevel(row.food_name, row.copper_amount);
        }

        return {
          id: row.id,
          timestamp: row.timestamp,
          dateStr: row.date_str,
          originalInput: row.original_input,
          foodName: row.food_name,
          copperAmount: row.copper_amount,
          calories: row.calories || 0,
          confidence: row.confidence,
          reasoning: row.reasoning,
          isManualOverride: row.is_manual_override,
          riskLevel: riskLevel
        };
      });
    } else {
      const json = localStorage.getItem(`coppercheck_data_${userId}`);
      return json ? JSON.parse(json) : [];
    }
  },

  async addEntry(userId: string, entry: FoodEntry): Promise<void> {
    if (supabase) {
      const row = {
        id: entry.id,
        user_id: userId,
        timestamp: entry.timestamp,
        date_str: entry.dateStr,
        original_input: entry.originalInput,
        food_name: entry.foodName,
        copper_amount: entry.copperAmount,
        calories: entry.calories,
        confidence: entry.confidence,
        reasoning: entry.reasoning,
        is_manual_override: entry.isManualOverride,
        risk_level: entry.riskLevel
      };
      
      const { error } = await supabase.from('food_entries').insert(row);
      
      if (error) {
        // RESILIENCE FIX: If risk_level column is missing (PGRST204), retry without it.
        // This prevents the app from breaking if the DB schema hasn't been updated yet.
        if (error.code === 'PGRST204' && error.message.includes('risk_level')) {
            console.warn("Database missing 'risk_level' column. Retrying insert without it.");
            const { risk_level, ...legacyRow } = row;
            const { error: retryError } = await supabase.from('food_entries').insert(legacyRow);
            if (retryError) throw retryError;
            return;
        }

        console.error("Supabase Add Entry Error:", error);
        throw error;
      }
    } else {
      const current = await this.getEntries(userId);
      current.push(entry);
      localStorage.setItem(`coppercheck_data_${userId}`, JSON.stringify(current));
    }
  },

  async deleteEntry(userId: string, entryId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase
        .from('food_entries')
        .delete()
        .eq('id', entryId)
        .eq('user_id', userId);
      if (error) {
        console.error("Supabase Delete Entry Error:", error);
        throw error;
      }
    } else {
      const current = await this.getEntries(userId);
      const filtered = current.filter(e => e.id !== entryId);
      localStorage.setItem(`coppercheck_data_${userId}`, JSON.stringify(filtered));
    }
  },

  async updateEntry(userId: string, entry: FoodEntry): Promise<void> {
    if (supabase) {
      const updates = {
        copper_amount: entry.copperAmount,
        calories: entry.calories,
        is_manual_override: entry.isManualOverride,
        reasoning: entry.reasoning,
        risk_level: entry.riskLevel
      };
      
      const { error } = await supabase
        .from('food_entries')
        .update(updates)
        .eq('id', entry.id)
        .eq('user_id', userId);
        
      if (error) {
        // RESILIENCE FIX: Retry update without risk_level if column missing
        if (error.code === 'PGRST204' && error.message.includes('risk_level')) {
            console.warn("Database missing 'risk_level' column. Retrying update without it.");
            const { risk_level, ...legacyUpdates } = updates;
            const { error: retryError } = await supabase
                .from('food_entries')
                .update(legacyUpdates)
                .eq('id', entry.id)
                .eq('user_id', userId);
            if (retryError) throw retryError;
            return;
        }
        console.error("Supabase Update Entry Error:", error);
        throw error;
      }
    } else {
      const current = await this.getEntries(userId);
      const index = current.findIndex(e => e.id === entry.id);
      if (index !== -1) {
        current[index] = entry;
        localStorage.setItem(`coppercheck_data_${userId}`, JSON.stringify(current));
      }
    }
  },

  // --- Settings ---
  async getSettings(userId: string): Promise<UserSettings> {
    if (supabase) {
      const { data, error } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', userId)
        .single();
      
      if (error) {
        if (error.code !== 'PGRST116') {
             console.error("Supabase Fetch Settings Error:", error);
        }
      }
      
      if (data) {
        return {
            dailyLimit: data.daily_limit,
            calorieLimit: data.calorie_limit || DEFAULT_CALORIE_LIMIT,
            showDisclaimer: data.show_disclaimer ?? true
        };
      }
      return { dailyLimit: DEFAULT_LIMIT, calorieLimit: DEFAULT_CALORIE_LIMIT, showDisclaimer: true };
    } else {
      const json = localStorage.getItem(`coppercheck_settings_${userId}`);
      if (json) {
        return JSON.parse(json);
      }
      return { dailyLimit: DEFAULT_LIMIT, calorieLimit: DEFAULT_CALORIE_LIMIT, showDisclaimer: true };
    }
  },

  async saveSettings(userId: string, settings: UserSettings): Promise<void> {
    if (supabase) {
      const row = {
        user_id: userId,
        daily_limit: settings.dailyLimit,
        calorie_limit: settings.calorieLimit,
        show_disclaimer: settings.showDisclaimer
      };
      
      const { error } = await supabase.from('user_settings').upsert(row);
      if (error) {
        console.error("Supabase Save Settings Error:", error);
        throw error;
      }
    } else {
      localStorage.setItem(`coppercheck_settings_${userId}`, JSON.stringify(settings));
    }
  },

  // --- Medications ---
  async getMedications(userId: string): Promise<Medication[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('medications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      
      if (error) {
        console.error("Get Meds Error", error);
        return [];
      }
      
      return (data || []).map((row: any) => ({
        id: row.id,
        name: row.name,
        dosage: row.dosage,
        instructions: row.instructions,
        waitMinutesBeforeFood: row.wait_minutes_before_food,
        waitMinutesAfterFood: row.wait_minutes_after_food
      }));
    } else {
      const json = localStorage.getItem(`coppercheck_meds_${userId}`);
      return json ? JSON.parse(json) : [];
    }
  },

  async addMedication(userId: string, med: Medication): Promise<void> {
    if (supabase) {
      const row = {
        id: med.id,
        user_id: userId,
        name: med.name,
        dosage: med.dosage,
        instructions: med.instructions,
        wait_minutes_before_food: med.waitMinutesBeforeFood,
        wait_minutes_after_food: med.waitMinutesAfterFood
      };
      await supabase.from('medications').insert(row);
    } else {
      const current = await this.getMedications(userId);
      current.push(med);
      localStorage.setItem(`coppercheck_meds_${userId}`, JSON.stringify(current));
    }
  },

  async deleteMedication(userId: string, medId: string): Promise<void> {
    if (supabase) {
      await supabase.from('medications').delete().eq('id', medId).eq('user_id', userId);
    } else {
      const current = await this.getMedications(userId);
      const filtered = current.filter(m => m.id !== medId);
      localStorage.setItem(`coppercheck_meds_${userId}`, JSON.stringify(filtered));
    }
  },

  async logMedication(userId: string, log: MedicationLog): Promise<void> {
    if (supabase) {
      const row = {
        id: log.id,
        user_id: userId,
        medication_id: log.medicationId,
        medication_name: log.medicationName,
        timestamp: log.timestamp,
        wait_minutes_before_food: log.waitMinutesBeforeFood
      };
      await supabase.from('medication_logs').insert(row);
    } else {
      const json = localStorage.getItem(`coppercheck_medlogs_${userId}`);
      const logs = json ? JSON.parse(json) : [];
      logs.push(log);
      localStorage.setItem(`coppercheck_medlogs_${userId}`, JSON.stringify(logs));
    }
  },

  async getLastMedLog(userId: string): Promise<MedicationLog | null> {
    if (supabase) {
      const { data, error } = await supabase
        .from('medication_logs')
        .select('*')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false })
        .limit(1)
        .single();
        
      if (error || !data) return null;
      
      return {
        id: data.id,
        medicationId: data.medication_id,
        medicationName: data.medication_name,
        timestamp: data.timestamp,
        waitMinutesBeforeFood: data.wait_minutes_before_food
      };
    } else {
      const json = localStorage.getItem(`coppercheck_medlogs_${userId}`);
      const logs: MedicationLog[] = json ? JSON.parse(json) : [];
      if (logs.length === 0) return null;
      return logs.sort((a, b) => b.timestamp - a.timestamp)[0];
    }
  }
};