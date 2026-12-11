import { TEST_ACHIEVEMENTS, TestAchievementKey } from '@tvia/contracts';

const TILE_COLORS: Record<TestAchievementKey, 'yellow' | 'white' | 'black'> = {
  spark: 'yellow',
  radar: 'white',
  compass: 'yellow',
  path: 'black',
  gathering: 'white',
  in_game: 'black',
  skill_boost: 'white',
  door_open: 'yellow',
};

export function AchievementBadge({
  badge,
  size = 96,
  locked = false,
}: {
  badge: TestAchievementKey;
  size?: number;
  locked?: boolean;
}) {
  const definition = TEST_ACHIEVEMENTS[badge];
  return (
    <div
      className={`achv ${locked ? 'achv--locked' : ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={definition.title}
      title={definition.title}
    >
      <div className={`achv__tile achv__tile--${TILE_COLORS[badge]}`}>
        {renderIcon(badge)}
      </div>
    </div>
  );
}

function renderIcon(badge: TestAchievementKey) {
  const props = { viewBox: '0 0 64 64', className: 'achv__icon' } as const;
  switch (badge) {
    case 'spark':
      return (
        <svg {...props}>
          <path
            d="M32 11c2.6 9.8 7.4 14.6 17 17-9.6 2.4-14.4 7.2-17 17-2.6-9.8-7.4-14.6-17-17 9.6-2.4 14.4-7.2 17-17Z"
            fill="#ffffff"
            stroke="#2b2b2b"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M13 14l3.5 3.5M51 14l-3.5 3.5M13 50l3.5-3.5M51 50l-3.5-3.5" stroke="#2b2b2b" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="50" cy="32" r="2.4" fill="#8b5cf6" />
        </svg>
      );
    case 'radar':
      return (
        <svg {...props}>
          <path
            d="M10 20l14-6 16 6 14-6v26l-14 6-16-6-14 6V20Z"
            fill="none"
            stroke="#2b2b2b"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M22 43c7-9 12 2 20-9" fill="none" stroke="#2b2b2b" strokeWidth="2.2" strokeDasharray="3 4" strokeLinecap="round" />
          <path d="M19 30c0-3 2-5 5-5s5 2 5 5c0 4-5 8-5 8s-5-4-5-8Z" fill="#ffd21f" stroke="#2b2b2b" strokeWidth="2" />
          <circle cx="24" cy="30" r="1.6" fill="#2b2b2b" />
          <path d="M39 38c0-2.6 1.8-4.4 4.4-4.4s4.4 1.8 4.4 4.4c0 3.4-4.4 7-4.4 7s-4.4-3.6-4.4-7Z" fill="#ffd21f" stroke="#2b2b2b" strokeWidth="2" />
          <circle cx="43.4" cy="38" r="1.4" fill="#2b2b2b" />
        </svg>
      );
    case 'compass':
      return (
        <svg {...props}>
          <circle cx="32" cy="33" r="18" fill="#ffffff" stroke="#2b2b2b" strokeWidth="4" />
          <path d="M32 11v4" stroke="#2b2b2b" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="10" r="3" fill="none" stroke="#2b2b2b" strokeWidth="2.5" />
          <path d="M32 33l9-11-4 14Z" fill="#ffd21f" stroke="#2b2b2b" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M32 33l-9 11 4-14Z" fill="#8b5cf6" stroke="#2b2b2b" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="32" cy="33" r="2.4" fill="#2b2b2b" />
        </svg>
      );
    case 'path':
      return (
        <svg {...props}>
          <path d="M12 48c9 0 8-16 18-16s10-14 19-14" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
          <circle cx="12" cy="48" r="4.2" fill="#ffd21f" stroke="#ffffff" strokeWidth="2" />
          <circle cx="32" cy="32" r="4.2" fill="#ffd21f" stroke="#ffffff" strokeWidth="2" />
          <path d="M50 18v13" stroke="#ffd21f" strokeWidth="3" strokeLinecap="round" />
          <path d="M50 18l11 4-11 4V18Z" fill="#ffd21f" />
          <path d="M16 14l2.5 2.5M48 50l-2.5-2.5" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'gathering':
      return (
        <svg {...props}>
          <rect x="12" y="16" width="40" height="36" rx="7" fill="#ffffff" stroke="#2b2b2b" strokeWidth="3" />
          <path d="M12 24h40" stroke="#2b2b2b" strokeWidth="3" />
          <rect x="12" y="16" width="40" height="9" rx="7" fill="#ffd21f" />
          <path d="M22 12v8M42 12v8" stroke="#2b2b2b" strokeWidth="4" strokeLinecap="round" />
          <rect x="19" y="29" width="6" height="6" rx="1.6" fill="#2b2b2b" />
          <rect x="29" y="29" width="6" height="6" rx="1.6" fill="#2b2b2b" />
          <rect x="39" y="29" width="6" height="6" rx="1.6" fill="#2b2b2b" />
          <path d="M21 43l4 4 8-9" fill="none" stroke="#8b5cf6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'in_game':
      return (
        <svg {...props}>
          <path d="M20 13h24v11c0 7-5 12-12 12s-12-5-12-12V13Z" fill="#ffd21f" stroke="#ffffff" strokeWidth="2" />
          <path d="M20 18h-6v4c0 5 3 8 8 9M44 18h6v4c0 5-3 8-8 9" fill="none" stroke="#ffd21f" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 36v10M23 52h18" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
          <path d="M32 18l2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8L32 18Z" fill="#ffffff" />
          <path d="M13 40l2.5 2M51 40l-2.5 2M16 51l2.5-2" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'skill_boost':
      return (
        <svg {...props}>
          <rect x="26" y="22" width="24" height="30" rx="5" fill="#8b5cf6" transform="rotate(14 38 37)" />
          <rect x="18" y="18" width="25" height="31" rx="5" fill="#ffffff" stroke="#2b2b2b" strokeWidth="2.4" transform="rotate(5 30 33)" />
          <rect x="11" y="15" width="25" height="32" rx="5" fill="#ffd21f" stroke="#2b2b2b" strokeWidth="2.4" />
          <path d="M25 23l-6 10h5l-2 8 8-11h-5l3-7Z" fill="#2b2b2b" />
        </svg>
      );
    case 'door_open':
      return (
        <svg {...props}>
          <path d="M20 11h18a3 3 0 0 1 3 3v36a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3Z" fill="#2b2b2b" stroke="#ffffff" strokeWidth="2" />
          <path d="M41 17l11 7v16l-11 7V17Z" fill="#ffffff" opacity="0.92" />
          <circle cx="33" cy="32" r="2.3" fill="#ffffff" />
          <path d="M48 32h11M55 28l4 4-4 4" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M51 17l2.5-2.5M51 47l2.5 2.5M15 31l-2.5-2.5" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}
