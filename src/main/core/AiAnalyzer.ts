// src/main/core/AiAnalyzer.ts
import { Finding, Target } from '@prisma/client';

export class AiAnalyzer {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  // Basic redaction to protect sensitive data before sending to OpenAI
  private redact(content: string): string {
    if (!content) return content;
    let redacted = content;
    // Redact JWTs
    redacted = redacted.replace(/eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/g, '[REDACTED_JWT]');
    // Redact Authorization headers
    redacted = redacted.replace(/(Authorization:\s*Bearer\s+)[^\s]+/gi, '$1[REDACTED_TOKEN]');
    // Redact common passwords in JSON/forms
    redacted = redacted.replace(/("password"\s*:\s*")[^"]+"/gi, '$1[REDACTED_PASSWORD]"');
    return redacted;
  }

  public async analyzeFinding(finding: Finding, target: Target): Promise<string> {
    if (!this.apiKey) {
      throw new Error('OpenAI API Key is not configured.');
    }

    const prompt = `
You are a Senior Web Security Expert. Analyze the following vulnerability finding and provide:
1. Executive Summary: What is the risk?
2. Attack Scenario: How an attacker would exploit this.
3. Remediation: Concrete steps to fix this, with code examples if applicable.

Target Details:
Hostname: ${target.hostname}
Protocol: ${target.protocol}

Vulnerability Details:
Title: ${finding.title}
Severity: ${finding.severity}
Description: ${this.redact(finding.description)}
Current Evidence: ${this.redact(finding.evidence || 'None')}

Please format your response in Markdown. Keep it professional, concise, and highly actionable.
    `;

    const isOpenAI = this.apiKey.startsWith('sk-') || this.apiKey.startsWith('sk-proj-');

    if (isOpenAI) {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: 'You are an elite application security engineer.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.3,
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(`OpenAI Error: ${response.statusText} - ${err?.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      return data.choices?.[0]?.message?.content || 'No analysis generated.';
    } else {
      // Use Gemini API
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          system_instruction: {
            parts: { text: 'You are an elite application security engineer.' }
          },
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.3
          }
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(`Gemini Error: ${response.statusText} - ${err?.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No analysis generated.';
    }
  }
}
