export function joinIntroLines(
  headline = '20+ years of',
  purpose = 'user research, product design, rapid prototyping, architecting, developing, and iterating.',
) {
  return [headline, purpose && `_${purpose}_`].filter(Boolean).join('\n\n')
}

export const introHeadline =
  'I bring more than twenty years of experience _designing_, _developing_, and _shipping_ software.'
