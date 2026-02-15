import { RiskLevel } from "../types";

// Common high copper foods associated with Wilson's Disease restrictions.
// This acts as a keyword fallback if the numeric estimation is borderline.
const HIGH_RISK_KEYWORDS = [
  'liver', 'organ meat', 'kidney', 'heart', 'brain',
  'oyster', 'shellfish', 'lobster', 'crab', 'clam', 'mussel', 'squid', 'octopus',
  'chocolate', 'cacao', 'cocoa',
  'mushroom', 'shiitake', 'portobello',
  'nut', 'cashew', 'walnut', 'almond', 'hazelnut', 'pecan',
  'seed', 'sunflower', 'pumpkin', 'sesame',
  'soy', 'tofu', 'tempeh', 'edamame', 'miso',
  'legume', 'lentil', 'chickpea', 'bean',
  'avocado', 'dried fruit', 'raisin', 'date', 'prune'
];

interface CopperAssessment {
  riskLevel: RiskLevel;
  title: string;
  message: string;
  details?: string;
  isHighRiskKeyword: boolean;
}

export const copperService = {
  /**
   * Checks if a food name contains high-risk keywords.
   */
  isHighRiskFood(foodName: string): boolean {
    const lowerName = foodName.toLowerCase();
    return HIGH_RISK_KEYWORDS.some(keyword => lowerName.includes(keyword));
  },

  /**
   * Calculates the intrinsic risk of a food item based on its copper content and name.
   * Useful for re-hydrating data if the stored risk level is missing.
   */
  getBasicRiskLevel(foodName: string, copperAmount: number): RiskLevel {
    const isKeywordMatch = this.isHighRiskFood(foodName);
    
    // High Risk (> 0.3mg OR Keyword Match with significant amount)
    if (copperAmount >= 0.3 || (isKeywordMatch && copperAmount >= 0.1)) {
      return 'high';
    }
    
    // Moderate Risk (0.1 - 0.29 mg)
    if (copperAmount >= 0.1) {
      return 'moderate';
    }

    return 'safe';
  },

  /**
   * Analyzes a potential food entry against current daily totals and limits.
   * 
   * Thresholds (Per Serving):
   * - < 0.1 mg: Safe
   * - 0.1 - 0.29 mg: Moderate (Informational)
   * - >= 0.3 mg: High (Warning)
   * 
   * Contextual (Daily Limit):
   * - If (Current + New) > Limit: Critical
   */
  assessRisk(
    foodName: string,
    copperAmount: number,
    currentDailyTotal: number,
    dailyLimit: number
  ): CopperAssessment {
    const projectedTotal = currentDailyTotal + copperAmount;
    const isKeywordMatch = this.isHighRiskFood(foodName);
    const remainingAfter = dailyLimit - projectedTotal;

    // 1. Check Critical Daily Limit Breach
    if (projectedTotal > dailyLimit) {
      return {
        riskLevel: 'critical',
        title: 'Daily Limit Exceeded',
        message: `This item pushes your daily total to ${projectedTotal.toFixed(2)} mg, exceeding your ${dailyLimit} mg limit.`,
        details: 'Consider reducing portion size or choosing a lower-copper alternative.',
        isHighRiskKeyword: isKeywordMatch
      };
    }

    // 2. Check Single Item High Risk
    // Use the basic risk logic here
    const basicRisk = this.getBasicRiskLevel(foodName, copperAmount);

    if (basicRisk === 'high') {
       return {
        riskLevel: 'high',
        title: 'High Copper Content',
        message: `Contains ${copperAmount.toFixed(2)} mg copper. This is a significant portion of your daily allowance.`,
        details: isKeywordMatch 
          ? `"${foodName}" is known to be naturally high in copper.` 
          : 'This portion size contains a high concentration of copper.',
        isHighRiskKeyword: isKeywordMatch
      };
    }

    if (basicRisk === 'moderate') {
      return {
        riskLevel: 'moderate',
        title: 'Moderate Copper',
        message: `Contains ${copperAmount.toFixed(2)} mg copper. You have ${remainingAfter.toFixed(2)} mg remaining today.`,
        isHighRiskKeyword: isKeywordMatch
      };
    }

    // 4. Safe
    return {
      riskLevel: 'safe',
      title: 'Low Copper',
      message: 'This food is generally safe.',
      isHighRiskKeyword: isKeywordMatch
    };
  }
};