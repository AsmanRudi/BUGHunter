export type ConfidenceLevel = 'CERTAIN' | 'FIRM' | 'TENTATIVE' | 'LOW';

export class VerificationEngine {
  /**
   * Evaluates evidence weights and returns a calculated Confidence Level.
   * This is a foundational confidence scoring system that can be expanded.
   */
  public static calculateConfidence(
    hasDirectProof: boolean,
    isReflectedInResponse: boolean,
    matchesRegex: boolean
  ): ConfidenceLevel {
    let score = 0;
    
    if (hasDirectProof) score += 50;
    if (isReflectedInResponse) score += 30;
    if (matchesRegex) score += 20;

    if (score >= 80) return 'CERTAIN';
    if (score >= 50) return 'FIRM';
    if (score >= 20) return 'TENTATIVE';
    return 'LOW';
  }
}
