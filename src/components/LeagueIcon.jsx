import React, { useState } from 'react';

const WorldCupSvg = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#17241D" stroke="#D4A017" strokeWidth="1.4" />
    <path
      d="M8.5 6.5h7v2.4c0 2.1-1.35 3.85-3.5 4.35-2.15-.5-3.5-2.25-3.5-4.35V6.5Z"
      fill="#EAB308"
    />
    <path d="M10.8 13.1h2.4v2.6h-2.4z" fill="#CA8A04" />
    <rect x="8.8" y="15.7" width="6.4" height="2" rx="0.8" fill="#EAB308" />
    <path d="M8.5 7.6H6.7a1.8 1.8 0 0 0 1.8 2.8M15.5 7.6h1.8a1.8 1.8 0 0 1-1.8 2.8" stroke="#EAB308" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const EuroSvg = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#13295A" stroke="#3B82F6" strokeWidth="1.4" />
    <path
      d="M9 6.8h6l-.7 5.2a2.3 2.3 0 0 1-4.6 0L9 6.8Z"
      fill="#E2E8F0"
    />
    <rect x="10.8" y="14" width="2.4" height="2.2" fill="#94A3B8" />
    <rect x="8.8" y="16.2" width="6.4" height="1.8" rx="0.8" fill="#CBD5E1" />
    <circle cx="12" cy="9.6" r="1.1" fill="#1D4ED8" />
  </svg>
);

const LeagueIcon = ({ league, size = 22 }) => {
  const [imgErr, setImgErr] = useState(false);

  if (!league) return null;

  if (league.iconType === 'world-cup') {
    return (
      <span className="league-icon-wrap" style={{ width: size, height: size }}>
        <WorldCupSvg size={size} />
      </span>
    );
  }

  if (league.iconType === 'euro') {
    return (
      <span className="league-icon-wrap" style={{ width: size, height: size }}>
        <EuroSvg size={size} />
      </span>
    );
  }

  if (league.logo && !imgErr) {
    return (
      <span
        className={`league-icon-wrap${league.lightBacking ? ' league-icon-wrap--light' : ''}`}
        style={{ width: size, height: size }}
      >
        <img
          src={league.logo}
          alt={league.name}
          width={size - 4}
          height={size - 4}
          className="league-icon-img"
          loading="lazy"
          onError={() => setImgErr(true)}
        />
      </span>
    );
  }

  return (
    <span className="league-icon-fallback" style={{ width: size, height: size }}>
      {league.code}
    </span>
  );
};

export default LeagueIcon;
