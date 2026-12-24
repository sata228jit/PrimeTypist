import { TestResult, UserProfile } from '../types';

export type ShareFormat = 'card' | 'social' | 'markdown' | 'minimal';

export interface ShareSnippetOptions {
  result: TestResult;
  user?: UserProfile;
  format: ShareFormat;
  includeName?: boolean;
  includeStreak?: boolean;
  includeMistakes?: boolean;
}

export function getProficiencyTier(wpm: number, accuracy: number): { tier: string; badge: string } {
  if (wpm >= 90 && accuracy >= 95) {
    return { tier: 'Grandmaster Typist', badge: '🏆' };
  } else if (wpm >= 70 && accuracy >= 93) {
    return { tier: 'Elite Typist', badge: '⚡' };
  } else if (wpm >= 50 && accuracy >= 90) {
    return { tier: 'Proficient Typist', badge: '🎯' };
  } else if (wpm >= 35 && accuracy >= 85) {
    return { tier: 'Intermediate Typist', badge: '⌨️' };
  } else {
    return { tier: 'Rising Typist', badge: '🌱' };
  }
}

export function generateShareSnippet(options: ShareSnippetOptions): string {
  const {
    result,
    user,
    format,
    includeName = true,
    includeStreak = true,
    includeMistakes = true,
  } = options;

  const { tier, badge } = getProficiencyTier(result.wpm, result.accuracy);
  const typistName = includeName && user?.name ? user.name : 'Typist';
  const streak = includeStreak && user?.streak ? user.streak : null;
  const dateStr = result.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  // Top mistakes
  const mistakesList = Object.entries(result.mistakesMap || {})
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 2)
    .map(([pair, count]) => `${pair.replace('→', ' -> ')} (${count}x)`);

  switch (format) {
    case 'card': {
      const lines: string[] = [
        `🏆 PRIMETYPIST • ACHIEVEMENT 🏆`,
        `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
        `👤 Typist:     ${typistName}`,
        `⚡ Net Speed:  ${result.wpm} WPM`,
        `🎯 Accuracy:   ${result.accuracy}%`,
        `⏱️ Duration:   ${result.durationSeconds}s (${result.testType || 'Standard Test'})`,
        `⌨️ Characters: ${result.correctChars} correct | ${result.errors} errors`,
        `🏅 Mastery:    ${badge} ${tier}`,
      ];

      if (streak) {
        lines.push(`🔥 Streak:     ${streak} Day Practice Streak`);
      }

      if (includeMistakes && mistakesList.length > 0) {
        lines.push(`🔍 Top Focus:  ${mistakesList.join(', ')}`);
      }

      lines.push(`📅 Date:       ${dateStr}`);
      lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      lines.push(`👉 Train & Master Typing at PrimeTypist!`);

      return lines.join('\n');
    }

    case 'social': {
      const parts: string[] = [
        `🚀 Just scored ${result.wpm} WPM with ${result.accuracy}% accuracy on PrimeTypist!`,
        `⏱️ ${result.durationSeconds}s test • ${result.correctChars} correct keystrokes • ${tier} ${badge}`,
      ];

      if (streak) {
        parts.push(`🔥 ${streak}-day practice streak ongoing!`);
      }

      parts.push(`#TypingSpeed #TouchTyping #WPM #PrimeTypist #SpeedTyping`);
      return parts.join('\n\n');
    }

    case 'markdown': {
      const lines: string[] = [
        `### 🏆 PrimeTypist Typing Achievement`,
        `> **Typist:** ${typistName}`,
        `> **Speed:** \`${result.wpm} WPM\` (Net)`,
        `> **Accuracy:** \`${result.accuracy}%\``,
        `> **Duration:** \`${result.durationSeconds}s\` | **Errors:** \`${result.errors}\``,
        `> **Rank:** ${badge} **${tier}**`,
      ];

      if (streak) {
        lines.push(`> **Streak:** 🔥 \`${streak} Days\``);
      }

      lines.push(`> **Date:** *${dateStr}*`);
      lines.push(``);
      lines.push(`*PrimeTypist · Personal Skill Showcase*`);

      return lines.join('\n');
    }

    case 'minimal': {
      return `⚡ PrimeTypist Result: ${result.wpm} WPM • ${result.accuracy}% Acc • ${result.durationSeconds}s test • ${result.errors} errors • ${tier} (${dateStr})`;
    }
  }
}

/**
 * Fallback-safe clipboard copy function
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to execCommand
  }

  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.error('Failed to copy text: ', err);
    return false;
  }
}
