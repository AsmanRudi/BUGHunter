import { db } from '../db/db';

export class RiskEngine {
  /**
   * Recalculates the risk score for a given asset based on its active findings.
   * Updates the `riskScore` field in the Asset table.
   * 
   * Scoring logic:
   * CRITICAL = 10 pts
   * HIGH = 7 pts
   * MEDIUM = 4 pts
   * LOW = 1 pt
   * INFORMATIONAL = 0 pts
   * 
   * Max score is capped at 100.
   */
  public static async calculateAssetRisk(assetId: string): Promise<number> {
    const findings = await db.finding.findMany({
      where: {
        target: {
          assetId: assetId
        },
        status: {
          notIn: ['FIXED', 'RESOLVED', 'FALSE_POSITIVE', 'ACCEPTED_RISK']
        }
      }
    });

    let totalScore = 0;

    for (const finding of findings) {
      switch (finding.severity.toUpperCase()) {
        case 'CRITICAL':
          totalScore += 10;
          break;
        case 'HIGH':
          totalScore += 7;
          break;
        case 'MEDIUM':
          totalScore += 4;
          break;
        case 'LOW':
          totalScore += 1;
          break;
        default:
          totalScore += 0;
          break;
      }
    }

    // Cap the score at 100
    const finalScore = Math.min(totalScore, 100);

    // Update the asset
    await db.asset.update({
      where: { id: assetId },
      data: { riskScore: finalScore }
    });

    return finalScore;
  }
}
