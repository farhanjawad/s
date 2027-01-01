export type BubbleConfidence = 'clear' | 'blank' | 'multiple' | 'unclear';

export function classifyBubble(markedCount: number, confidence: number): BubbleConfidence {
  if (confidence < 0.6) return 'unclear';
  if (markedCount === 0) return 'blank';
  if (markedCount === 1) return 'clear';
  return 'multiple';
}
