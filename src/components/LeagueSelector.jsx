import React from 'react';
import { LEAGUES } from '../data/leagues';
import LeagueIcon from './LeagueIcon';
import './LeagueSelector.css';

const LeagueSelector = ({ selectedLeague, onSelect }) => {
  return (
    <div className="fm-league-strip-wrap" role="tablist" aria-label="Pilih Liga">
      <div className="fm-league-strip">
        {LEAGUES.map((league) => {
          const isActive = selectedLeague === league.code;
          return (
            <button
              key={league.code}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`fm-league-pill${isActive ? ' active' : ''}`}
              onClick={() => onSelect(league.code)}
              title={league.name}
            >
              <LeagueIcon league={league} size={20} />
              <span className="fm-league-pill-name">{league.shortName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default LeagueSelector;
