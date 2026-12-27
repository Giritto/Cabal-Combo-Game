import { SKILL_SHEET, CLASS_SHEET, CLASS_SHEET_SIZE } from '../data/skills.js';

// Renders a skill icon from the nipperlug skill sprite sheet using the source offsets.
export function SkillIcon({ skill, size = 40, className = '' }) {
  const icon = skill && skill.icon;
  if (!icon) {
    return <div className={`icon-empty ${className}`} style={{ width: size, height: size }} aria-hidden="true" />;
  }
  const [x, y, sw, sh] = icon;
  // One cell is 38px on the native 878px-wide sheet. Percentages let the icon fill any box size.
  const cell = (sw * 38) / 878;
  return (
    <div
      className={`skill-icon ${className}`}
      role="img"
      aria-label={skill.name}
      style={{
        width: size,
        aspectRatio: 1,
        backgroundImage: `url(${SKILL_SHEET})`,
        backgroundPosition: `${(-x / (sw - cell)) * 100}% ${(-y / (sh - cell)) * 100}%`,
        backgroundSize: `${(sw / cell) * 100}% ${(sh / cell) * 100}%`,
      }}
    />
  );
}

// Renders a class badge from the nipperlug class sprite sheet.
export function ClassIcon({ cls, size = 40, className = '' }) {
  const [x, y] = cls.classIcon;
  return (
    <div
      className={`class-icon ${className}`}
      role="img"
      aria-label={cls.name}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${CLASS_SHEET})`,
        backgroundPosition: `${-x * (size / 48)}px ${-y * (size / 48)}px`,
        backgroundSize: `${CLASS_SHEET_SIZE * (size / 48)}px ${CLASS_SHEET_SIZE * (size / 48)}px`,
      }}
    />
  );
}
