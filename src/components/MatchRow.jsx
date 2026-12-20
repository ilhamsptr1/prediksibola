import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePredictions } from '../context/PredictionContext';
import { Cpu, Users } from 'lucide-react';
import H2HModal from './H2HModal';
import LineupModal from './LineupModal';
import './MatchRow.css';

const TeamCrest = ({ team }) => {
  const [err, setErr] = useState(false);
  if (team.crest && !err) {
    return (
      <img
        src={team.crest}
        alt={team.name}
        width={22}
        height={22}
        loading="lazy"
        className="row-crest"
        onError={() => setErr(true)}
      />
    );
  }
  const abbr = (team.code || team.shortName || team.name || '?').slice(0, 3).toUpperCase();
  return <span className="row-crest-fallback" aria-hidden="true">{abbr}</span>;
};

const PitchIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="2" width="18" height="20" rx="2" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <circle cx="12" cy="12" r="3" />
    <path d="M8 2v3h8V2" />
    <path d="M8 22v-3h8v3" />
  </svg>
);

const useRowCountdown = (targetDate, enabled) => {
  const calc = () => {
    if (!enabled || !targetDate) return null;
    const diff = new Date(targetDate).getTime() - Date.now();
    if (isNaN(diff) || diff <= 0) return null;
    const d = Math.floor(diff / 86400000);
    if (d >= 7) return null;
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return { d, h, m, s, urgent: diff < 3600000 };
  };

  const [left, setLeft] = useState(calc);

  useEffect(() => {
    if (!enabled || !targetDate) return;
    setLeft(calc());
    const id = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(id);
  }, [targetDate, enabled]);

  return left;
};

const MatchRow = ({ match }) => {
  const navigate = useNavigate();
  const { generateAIPrediction, getPredictionForMatch } = usePredictions();
  const pred = getPredictionForMatch(match.id);

  const [isPredicting, setIsPredicting] = useState(false);
  const [showH2H, setShowH2H] = useState(false);
  const [showLineup, setShowLineup] = useState(false);

  const isLive = match.status === 'LIVE';
  const isFinished = match.status === 'FINISHED';
  const isScheduled = !isLive && !isFinished;

  const rawDate = match.utcDate || match.date;
  const parsedDate = rawDate ? new Date(rawDate) : null;
  const isValidDate = parsedDate && !isNaN(parsedDate.getTime());

  const matchTime = isValidDate
    ? parsedDate
        .toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Jakarta',
        })
        .replace(/\./g, ':')
    : '--:--';

  const matchShortDate = isValidDate
    ? parsedDate.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Jakarta',
      })
    : '';

  const countdown = useRowCountdown(rawDate, isScheduled);
  const pad = (n) => String(n).padStart(2, '0');

  const hs = match.score?.home;
  const as = match.score?.away;
  const homeWon = isFinished && hs != null && as != null && hs > as;
  const awayWon = isFinished && hs != null && as != null && as > hs;

  const handlePredict = async (e) => {
    e.stopPropagation();
    if (isPredicting || pred) return;
    setIsPredicting(true);
    try {
      await generateAIPrediction(match);
    } finally {
      setIsPredicting(false);
    }
  };

  return (
    <>
      <div
        className={`match-row${isLive ? ' match-row--live' : ''}${isFinished ? ' match-row--finished' : ''}`}
        onClick={() => navigate(`/match/${match.id}`)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(`/match/${match.id}`);
          }
        }}
      >
        <div className="match-row-main">
          {/* Status Column */}
          <div className="row-status-col">
            {isLive ? (
              <span className="row-pill-live tabular-nums">
                {match.minute ? `${match.minute}'` : 'LIVE'}
              </span>
            ) : isFinished ? (
              <div className="row-status-ft">
                <span className="row-pill-ft">FT</span>
                {matchShortDate && <span className="row-status-sub">{matchShortDate}</span>}
              </div>
            ) : (
              <div className="row-status-time">
                <span className="row-time-main tabular-nums">{matchTime}</span>
                {countdown ? (
                  <span className={`row-countdown tabular-nums${countdown.urgent ? ' urgent' : ''}`}>
                    {countdown.d > 0
                      ? `${countdown.d}h ${pad(countdown.h)}j`
                      : `${pad(countdown.h)}:${pad(countdown.m)}`}
                  </span>
                ) : (
                  matchShortDate && <span className="row-status-sub">{matchShortDate}</span>
                )}
              </div>
            )}
          </div>

          {/* Teams + Center Score Axis (FotMob symmetric grid) */}
          <div className="row-match-axis">
            <div className="row-team row-team--home">
              <span className={`row-team-name${awayWon ? ' muted' : ''}${homeWon ? ' winner' : ''}`}>
                {match.homeTeam.shortName || match.homeTeam.name}
              </span>
              <TeamCrest team={match.homeTeam} />
            </div>

            <div className="row-center">
              {isFinished || isLive ? (
                <div className={`row-score tabular-nums${isLive ? ' row-score--live' : ''}`}>
                  <span className={homeWon ? 'score-win' : awayWon ? 'score-lose' : ''}>
                    {hs ?? '-'}
                  </span>
                  <span className="score-sep">-</span>
                  <span className={awayWon ? 'score-win' : homeWon ? 'score-lose' : ''}>
                    {as ?? '-'}
                  </span>
                </div>
              ) : pred ? (
                <div className="row-score row-score--pred tabular-nums" title="Prediksi Skor AI">
                  <span>{pred.homeScore}</span>
                  <span className="score-sep">-</span>
                  <span>{pred.awayScore}</span>
                </div>
              ) : (
                <span className="row-vs tabular-nums">{matchTime}</span>
              )}

              {pred && (
                <div
                  className="row-prob-bar"
                  title={`Peluang AI: ${pred.probabilities.home}% / ${pred.probabilities.draw}% / ${pred.probabilities.away}%`}
                >
                  <span className="row-prob-seg home" style={{ width: `${pred.probabilities.home}%` }} />
                  <span className="row-prob-seg draw" style={{ width: `${pred.probabilities.draw}%` }} />
                  <span className="row-prob-seg away" style={{ width: `${pred.probabilities.away}%` }} />
                </div>
              )}
            </div>

            <div className="row-team row-team--away">
              <TeamCrest team={match.awayTeam} />
              <span className={`row-team-name${homeWon ? ' muted' : ''}${awayWon ? ' winner' : ''}`}>
                {match.awayTeam.shortName || match.awayTeam.name}
              </span>
            </div>
          </div>

          {/* Quick Actions (Right column on Desktop, clean sub-bar on Mobile) */}
          <div className="row-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="row-btn row-btn--lineup"
              onClick={(e) => {
                e.stopPropagation();
                setShowLineup(true);
              }}
              title="Susunan Pemain (Lineup)"
            >
              <PitchIcon />
              <span className="row-btn-text">Lineup</span>
            </button>

            <button
              type="button"
              className={`row-btn row-btn--ai${pred ? ' has-pred' : ''}${isPredicting ? ' loading' : ''}`}
              onClick={handlePredict}
              title="Prediksi AI"
            >
              <Cpu size={13} />
              <span className="row-btn-text tabular-nums">
                {isPredicting
                  ? '...'
                  : pred
                  ? `${pred.probabilities.home}%`
                  : 'AI'}
              </span>
            </button>

            <button
              type="button"
              className="row-btn row-btn--h2h"
              onClick={(e) => {
                e.stopPropagation();
                setShowH2H(true);
              }}
              title="Head to Head"
              aria-label="Lihat Head to Head"
            >
              <Users size={13} />
              <span className="row-btn-text row-btn-text--mobile-only">H2H</span>
            </button>
          </div>
        </div>
      </div>

      {showH2H && <H2HModal match={match} onClose={() => setShowH2H(false)} />}
      {showLineup && <LineupModal match={match} onClose={() => setShowLineup(false)} />}
    </>
  );
};

export default MatchRow;
