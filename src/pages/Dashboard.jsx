import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import MatchRow from '../components/MatchRow';
import LeagueSelector from '../components/LeagueSelector';
import LeagueIcon from '../components/LeagueIcon';
import { usePredictions } from '../context/PredictionContext';
import { useFavorites } from '../context/FavoritesContext';
import { useMatches } from '../hooks/useMatches';
import { LEAGUES, getLeague } from '../data/leagues';
import { fetchLeagueStandings } from '../services/footballApi';
import { calculateStandings } from '../utils/standings';
import { FIFA_RANKING } from '../data/fifaRanking';
import {
  RefreshCw,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Cpu,
  List,
  Star,
  TrendingUp,
  Newspaper,
  Search,
  X,
  AlertCircle,
} from 'lucide-react';
import './Dashboard.css';

const getActiveMatchday = (matches) => {
  if (!matches.length) return null;

  const liveMatch = matches.find((m) => m.status === 'LIVE');
  if (liveMatch) return liveMatch.matchday;

  const scheduledMatches = matches.filter((m) => m.status === 'SCHEDULED');
  if (scheduledMatches.length) {
    const sorted = [...scheduledMatches].sort(
      (a, b) => new Date(a.utcDate || a.date) - new Date(b.utcDate || b.date)
    );
    return sorted[0].matchday;
  }

  const mds = [...new Set(matches.map((m) => m.matchday).filter(Boolean))]
    .map(Number)
    .sort((a, b) => b - a);
  return mds[0] ?? null;
};

const formatGroupLabel = (raw) => {
  if (!raw || raw === 'Lainnya') return 'Pertandingan';
  const cleaned = raw.replace(/^grup\s+/i, '').replace(/^group\s+/i, '');
  if (/^[A-Z0-9]{1,2}$/i.test(cleaned.trim())) {
    return `Grup ${cleaned.trim().toUpperCase()}`;
  }
  return raw;
};

const FIFA_ISO = {
  Argentina: 'ar',
  Spain: 'es',
  France: 'fr',
  England: 'gb-eng',
  Brazil: 'br',
};

const STATUS_TABS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'LIVE', label: 'Live' },
  { key: 'SCHEDULED', label: 'Akan Datang' },
  { key: 'FINISHED', label: 'Selesai' },
];

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    selectedLeagueCode,
    setSelectedLeagueCode,
    predictions,
    generateAIPrediction,
    getPredictionForMatch,
  } = usePredictions();
  const { count: favCount } = useFavorites();

  const selectedLeague = getLeague(selectedLeagueCode);
  const { matches, loading, isLive, lastUpdated, error, hasLiveNow, refresh } =
    useMatches(selectedLeagueCode);

  const searchQuery = searchParams.get('q') || '';
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [spotlightLoading, setSpotlightLoading] = useState(false);
  const [miniStandings, setMiniStandings] = useState([]);

  const matchdays = useMemo(
    () =>
      [...new Set(matches.map((m) => m.matchday).filter(Boolean))]
        .map(Number)
        .sort((a, b) => a - b),
    [matches]
  );

  const autoMD = useMemo(() => getActiveMatchday(matches), [matches]);
  const [selectedMatchday, setSelectedMatchday] = useState(null);

  useEffect(() => {
    setSelectedMatchday(autoMD);
    setStatusFilter('ALL');
    setCollapsedGroups({});
  }, [selectedLeagueCode, autoMD]);

  // Mini standings for desktop right sidebar
  useEffect(() => {
    let active = true;
    if (selectedLeague?.hasGroups) {
      const grouped = calculateStandings(matches, predictions);
      const firstKey = Object.keys(grouped).sort()[0];
      const rows = firstKey
        ? grouped[firstKey].slice(0, 5).map((r) => ({
            name: r.team.name,
            crest: r.team.flag,
            mp: r.mp,
            gd: r.gd,
            pts: r.pts,
          }))
        : [];
      setMiniStandings(rows);
      return;
    }

    fetchLeagueStandings(selectedLeagueCode)
      .then(({ standings }) => {
        if (!active) return;
        const table = standings?.[0]?.table || [];
        setMiniStandings(
          table.slice(0, 5).map((r) => ({
            name: r.team?.shortName || r.team?.name || '',
            crest: r.team?.crest || '',
            mp: r.playedGames,
            gd: r.goalDifference,
            pts: r.points,
          }))
        );
      })
      .catch(() => {
        if (active) setMiniStandings([]);
      });

    return () => {
      active = false;
    };
  }, [selectedLeagueCode, selectedLeague?.hasGroups, matches, predictions]);

  const handleLeagueSelect = (code) => {
    setSelectedLeagueCode(code);
  };

  const setSearchQuery = (val) => {
    if (val.trim()) {
      setSearchParams({ q: val }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  // Matches in current matchday (before status filter)
  const mdMatches = useMemo(() => {
    return matches.filter((m) => {
      const mdOk =
        searchQuery.trim() !== '' ||
        selectedMatchday === null ||
        Number(m.matchday) === Number(selectedMatchday);
      const searchOk =
        !searchQuery.trim() ||
        m.homeTeam.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.awayTeam.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.homeTeam.shortName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.awayTeam.shortName || '').toLowerCase().includes(searchQuery.toLowerCase());
      return mdOk && searchOk;
    });
  }, [matches, selectedMatchday, searchQuery]);

  // Apply status tab
  const filteredMatches = useMemo(() => {
    if (statusFilter === 'ALL') return mdMatches;
    return mdMatches.filter((m) => m.status === statusFilter);
  }, [mdMatches, statusFilter]);

  // Sort: LIVE first, then SCHEDULED, then FINISHED
  const sortedMatches = useMemo(() => {
    const order = { LIVE: 0, SCHEDULED: 1, FINISHED: 2 };
    return [...filteredMatches].sort((a, b) => {
      const statusDiff = (order[a.status] ?? 1) - (order[b.status] ?? 1);
      if (statusDiff !== 0) return statusDiff;
      return new Date(a.utcDate || a.date) - new Date(b.utcDate || b.date);
    });
  }, [filteredMatches]);

  const isGroupComp = selectedLeague?.hasGroups;
  const groups = useMemo(() => {
    if (!isGroupComp) return null;
    const grpMap = {};
    sortedMatches.forEach((m) => {
      const key = m.group || 'Lainnya';
      if (!grpMap[key]) grpMap[key] = [];
      grpMap[key].push(m);
    });
    return grpMap;
  }, [sortedMatches, isGroupComp]);

  const mdIndex = matchdays.indexOf(Number(selectedMatchday));
  const prevMD = mdIndex > 0 ? matchdays[mdIndex - 1] : null;
  const nextMD = mdIndex < matchdays.length - 1 ? matchdays[mdIndex + 1] : null;

  const liveCount = mdMatches.filter((m) => m.status === 'LIVE').length;
  const finishedCount = mdMatches.filter((m) => m.status === 'FINISHED').length;

  const lastUpdatedStr = lastUpdated
    ? lastUpdated
        .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
        .replace(/\./g, ':')
    : '-';

  // Featured match for Prediksi Bola signature "Sorotan AI" widget
  const spotlightMatch = useMemo(() => {
    if (!mdMatches.length) return null;
    return (
      mdMatches.find((m) => m.status === 'LIVE') ||
      mdMatches.find((m) => m.status === 'SCHEDULED') ||
      mdMatches[0]
    );
  }, [mdMatches]);

  const spotlightPred = spotlightMatch ? getPredictionForMatch(spotlightMatch.id) : null;

  const handleSpotlightPredict = async () => {
    if (!spotlightMatch || spotlightLoading) return;
    setSpotlightLoading(true);
    try {
      await generateAIPrediction(spotlightMatch);
    } finally {
      setSpotlightLoading(false);
    }
  };

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fm-dashboard animate-fade-in">
      {/* Mobile / Small-Tablet Horizontal League Bar */}
      <div className="fm-mobile-leagues">
        <LeagueSelector selectedLeague={selectedLeagueCode} onSelect={handleLeagueSelect} />
      </div>

      {/* 3-Column FotMob Desktop Shell */}
      <div className="fm-layout">
        {/* LEFT RAIL: Top Leagues & Quick Links (Desktop + Tablet) */}
        <aside className="fm-left-rail" aria-label="Daftar Liga">
          <section className="fm-card fm-rail-card">
            <h2 className="fm-rail-heading">Liga Populer</h2>
            <div className="fm-league-list">
              {LEAGUES.map((league) => {
                const active = league.code === selectedLeagueCode;
                return (
                  <button
                    key={league.code}
                    type="button"
                    className={`fm-league-list-item${active ? ' active' : ''}`}
                    onClick={() => handleLeagueSelect(league.code)}
                  >
                    <LeagueIcon league={league} size={22} />
                    <span className="fm-league-item-text">
                      <span className="fm-league-item-name">{league.name}</span>
                      <span className="fm-league-item-region">{league.region}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="fm-card fm-rail-card">
            <h2 className="fm-rail-heading">Menu Cepat</h2>
            <div className="fm-quick-nav">
              <Link to="/standings" className="fm-quick-link">
                <List size={15} />
                <span>Klasemen Lengkap</span>
              </Link>
              <Link to="/favorites" className="fm-quick-link">
                <Star size={15} />
                <span>Pertandingan Favorit</span>
                {favCount > 0 && <span className="fm-quick-count">{favCount}</span>}
              </Link>
              <Link to="/leaderboard" className="fm-quick-link">
                <TrendingUp size={15} />
                <span>Peringkat FIFA</span>
              </Link>
              <Link to="/news" className="fm-quick-link">
                <Newspaper size={15} />
                <span>Berita Sepak Bola</span>
              </Link>
            </div>
          </section>
        </aside>

        {/* CENTER COLUMN: Matchday Bar + Collapsible FotMob Match Feed */}
        <section className="fm-center-col" aria-label="Jadwal Pertandingan">
          {/* Top Control Card (FotMob Date/Matchday Switcher + Status Tabs) */}
          <div className="fm-card fm-control-card">
            <div className="fm-control-top">
              <button
                type="button"
                className="fm-step-btn"
                onClick={() => prevMD !== null && setSelectedMatchday(prevMD)}
                disabled={prevMD === null}
                aria-label="Matchday sebelumnya"
              >
                <ChevronLeft size={18} />
              </button>

              <div className="fm-control-title-wrap">
                <div className="fm-control-title-row">
                  <LeagueIcon league={selectedLeague} size={20} />
                  <h1 className="fm-control-title">
                    {selectedLeague?.name || 'Jadwal'}
                    {selectedMatchday && !searchQuery ? ` · MD ${selectedMatchday}` : ''}
                  </h1>
                  {hasLiveNow && liveCount > 0 && (
                    <span className="fm-live-count-pill">{liveCount} LIVE</span>
                  )}
                </div>
                <span className="fm-control-sub tabular-nums">
                  {isLive ? 'Live API' : 'Data Lokal'} · Diperbarui {lastUpdatedStr}
                  {mdMatches.length > 0 && ` · ${finishedCount}/${mdMatches.length} selesai`}
                </span>
              </div>

              <div className="fm-control-right-btns">
                <button
                  type="button"
                  className="fm-step-btn"
                  onClick={refresh}
                  disabled={loading}
                  title="Muat ulang data"
                  aria-label="Muat ulang jadwal"
                >
                  <RefreshCw size={15} className={loading ? 'spinning' : ''} />
                </button>
                <button
                  type="button"
                  className="fm-step-btn"
                  onClick={() => nextMD !== null && setSelectedMatchday(nextMD)}
                  disabled={nextMD === null}
                  aria-label="Matchday berikutnya"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            {/* Active Search Indicator Banner */}
            {searchQuery && (
              <div className="fm-active-search-bar">
                <span className="fm-active-search-text">
                  <Search size={13} />
                  Menampilkan hasil untuk <strong>"{searchQuery}"</strong> ({sortedMatches.length})
                </span>
                <button
                  type="button"
                  className="fm-active-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={13} /> Reset
                </button>
              </div>
            )}

            {/* Status Filter Chips + Matchday Pills */}
            <div className="fm-control-filters">
              <div className="fm-status-tabs" role="tablist" aria-label="Filter status">
                {STATUS_TABS.map((tab) => {
                  const isActive = statusFilter === tab.key;
                  const count =
                    tab.key === 'LIVE' ? liveCount : null;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`fm-status-chip${isActive ? ' active' : ''}`}
                      onClick={() => setStatusFilter(tab.key)}
                    >
                      {tab.key === 'LIVE' && liveCount > 0 && <span className="live-dot" />}
                      <span>{tab.label}</span>
                      {count > 0 && <span className="fm-chip-count">{count}</span>}
                    </button>
                  );
                })}
              </div>

              {matchdays.length > 1 && !searchQuery && (
                <div className="fm-md-strip" aria-label="Pilih Matchday">
                  {matchdays.map((md) => {
                    const isActive = Number(selectedMatchday) === md;
                    const isAuto = md === Number(autoMD);
                    return (
                      <button
                        key={md}
                        type="button"
                        className={`fm-md-pill${isActive ? ' active' : ''}`}
                        onClick={() => setSelectedMatchday(md)}
                      >
                        <span>MD {md}</span>
                        {isAuto && !isActive && <span className="fm-md-current-dot" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="fm-error-notice" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && matches.length === 0 && (
            <div className="fm-card fm-skeleton-card">
              <div className="fm-skeleton-header" />
              {[...Array(7)].map((_, i) => (
                <div key={i} className="fm-skeleton-row" />
              ))}
            </div>
          )}

          {/* Empty League State */}
          {!loading && matches.length === 0 && (
            <div className="fm-card fm-empty-card">
              <CalendarOff size={36} className="fm-empty-icon" />
              <h3>Jadwal belum tersedia</h3>
              <p>
                Data pertandingan untuk <strong>{selectedLeague?.name}</strong> belum tersedia saat ini.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={selectedLeagueCode === 'WC' ? refresh : () => handleLeagueSelect('WC')}
              >
                {selectedLeagueCode === 'WC' ? 'Muat Ulang Jadwal' : 'Buka Jadwal Piala Dunia'}
              </button>
            </div>
          )}

          {/* Match List (FotMob Collapsible Cards) */}
          {matches.length > 0 && sortedMatches.length > 0 && (
            <div className="fm-match-groups">
              {isGroupComp && groups && !searchQuery ? (
                Object.entries(groups)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([grpName, grpMatches]) => {
                    const isCollapsed = !!collapsedGroups[grpName];
                    const cleanTitle = formatGroupLabel(grpName);
                    return (
                      <div key={grpName} className="fm-card fm-match-card">
                        <button
                          type="button"
                          className="fm-match-card-header"
                          onClick={() => toggleGroup(grpName)}
                          aria-expanded={!isCollapsed}
                        >
                          <div className="fm-match-card-title-group">
                            <LeagueIcon league={selectedLeague} size={20} />
                            <div className="fm-match-card-titles">
                              <span className="fm-match-card-comp">{selectedLeague?.name}</span>
                              <span className="fm-match-card-sep">·</span>
                              <span className="fm-match-card-group">{cleanTitle}</span>
                            </div>
                          </div>
                          <div className="fm-match-card-right">
                            <span className="fm-match-card-count tabular-nums">
                              {grpMatches.length} laga
                            </span>
                            <ChevronDown
                              size={16}
                              className={`fm-collapse-chevron${isCollapsed ? ' collapsed' : ''}`}
                            />
                          </div>
                        </button>

                        {!isCollapsed && (
                          <div className="fm-match-card-body">
                            {grpMatches.map((m) => (
                              <MatchRow key={m.id} match={m} />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
              ) : (
                <div className="fm-card fm-match-card">
                  <div className="fm-match-card-header fm-match-card-header--static">
                    <div className="fm-match-card-title-group">
                      <LeagueIcon league={selectedLeague} size={20} />
                      <div className="fm-match-card-titles">
                        <span className="fm-match-card-comp">{selectedLeague?.name}</span>
                        {selectedMatchday && !searchQuery && (
                          <>
                            <span className="fm-match-card-sep">·</span>
                            <span className="fm-match-card-group">
                              Matchday {selectedMatchday}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="fm-match-card-count tabular-nums">
                      {sortedMatches.length} laga
                    </span>
                  </div>
                  <div className="fm-match-card-body">
                    {sortedMatches.map((m) => (
                      <MatchRow key={m.id} match={m} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Empty Filter State */}
          {!loading && matches.length > 0 && sortedMatches.length === 0 && (
            <div className="fm-card fm-empty-card">
              <h3>Tidak ada pertandingan cocok</h3>
              <p>Coba ubah filter status atau hapus kata kunci pencarian.</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setStatusFilter('ALL');
                  setSearchQuery('');
                }}
              >
                Tampilkan Semua
              </button>
            </div>
          )}
        </section>

        {/* RIGHT RAIL: Signature AI Spotlight + Mini Standings + Top FIFA (Desktop) */}
        <aside className="fm-right-rail" aria-label="Ringkasan dan Analisis AI">
          {/* Signature Widget 1: Prediksi Bola AI Spotlight */}
          {spotlightMatch && (
            <section className="fm-card fm-widget-card">
              <div className="fm-widget-head">
                <h2 className="fm-widget-title">
                  <Cpu size={14} className="fm-widget-accent-icon" />
                  <span>Sorotan AI</span>
                </h2>
                <span className="fm-widget-sub">{selectedLeague?.shortName}</span>
              </div>

              <div className="fm-spotlight-match">
                <div className="fm-spotlight-team">
                  {spotlightMatch.homeTeam.crest && (
                    <img
                      src={spotlightMatch.homeTeam.crest}
                      alt={spotlightMatch.homeTeam.name}
                      width={30}
                      height={30}
                      className="fm-spotlight-crest"
                    />
                  )}
                  <span className="fm-spotlight-name">
                    {spotlightMatch.homeTeam.shortName || spotlightMatch.homeTeam.name}
                  </span>
                </div>

                <div className="fm-spotlight-center">
                  {spotlightPred ? (
                    <span className="fm-spotlight-pred-score tabular-nums">
                      {spotlightPred.homeScore} - {spotlightPred.awayScore}
                    </span>
                  ) : spotlightMatch.status === 'FINISHED' || spotlightMatch.status === 'LIVE' ? (
                    <span className="fm-spotlight-actual-score tabular-nums">
                      {spotlightMatch.score?.home ?? '-'} - {spotlightMatch.score?.away ?? '-'}
                    </span>
                  ) : (
                    <span className="fm-spotlight-vs">VS</span>
                  )}
                  <span className="fm-spotlight-tag">
                    {spotlightPred ? 'Proyeksi AI' : spotlightMatch.status === 'LIVE' ? 'LIVE' : 'Match Center'}
                  </span>
                </div>

                <div className="fm-spotlight-team">
                  {spotlightMatch.awayTeam.crest && (
                    <img
                      src={spotlightMatch.awayTeam.crest}
                      alt={spotlightMatch.awayTeam.name}
                      width={30}
                      height={30}
                      className="fm-spotlight-crest"
                    />
                  )}
                  <span className="fm-spotlight-name">
                    {spotlightMatch.awayTeam.shortName || spotlightMatch.awayTeam.name}
                  </span>
                </div>
              </div>

              {spotlightPred ? (
                <div className="fm-spotlight-probs">
                  <div className="fm-spotlight-bar">
                    <span
                      className="home"
                      style={{ width: `${spotlightPred.probabilities.home}%` }}
                    />
                    <span
                      className="draw"
                      style={{ width: `${spotlightPred.probabilities.draw}%` }}
                    />
                    <span
                      className="away"
                      style={{ width: `${spotlightPred.probabilities.away}%` }}
                    />
                  </div>
                  <div className="fm-spotlight-prob-labels tabular-nums">
                    <span>
                      <strong>{spotlightPred.probabilities.home}%</strong> Tuan Rumah
                    </span>
                    <span>
                      <strong>{spotlightPred.probabilities.draw}%</strong> Seri
                    </span>
                    <span>
                      <strong>{spotlightPred.probabilities.away}%</strong> Tamu
                    </span>
                  </div>
                  <button
                    type="button"
                    className="fm-widget-cta fm-widget-cta--secondary"
                    onClick={() => navigate(`/match/${spotlightMatch.id}`)}
                  >
                    <span>Buka Match Center</span>
                  </button>
                </div>
              ) : (
                <div className="fm-spotlight-actions">
                  <button
                    type="button"
                    className="fm-widget-cta"
                    onClick={handleSpotlightPredict}
                    disabled={spotlightLoading}
                  >
                    <Cpu size={14} />
                    <span>{spotlightLoading ? 'Menghitung...' : 'Hitung Peluang AI'}</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Widget 2: Mini Standings */}
          {miniStandings.length > 0 && (
            <section className="fm-card fm-widget-card">
              <div className="fm-widget-head">
                <h2 className="fm-widget-title">Klasemen {selectedLeague?.shortName}</h2>
                <Link to="/standings" className="fm-widget-more">
                  Semua <ChevronRight size={13} />
                </Link>
              </div>
              <table className="fm-mini-table tabular-nums">
                <thead>
                  <tr>
                    <th>#</th>
                    <th className="left">Tim</th>
                    <th>M</th>
                    <th>SG</th>
                    <th>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {miniStandings.map((row, idx) => (
                    <tr key={row.name || idx}>
                      <td className={`pos${idx < 4 ? ' top' : ''}`}>{idx + 1}</td>
                      <td className="team">
                        {row.crest && (
                          <img src={row.crest} alt="" width={16} height={16} className="mini-crest" />
                        )}
                        <span>{row.name}</span>
                      </td>
                      <td>{row.mp}</td>
                      <td>{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                      <td className="pts">{row.pts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Widget 3: Top 5 FIFA World Ranking */}
          <section className="fm-card fm-widget-card">
            <div className="fm-widget-head">
              <h2 className="fm-widget-title">Top 5 FIFA Ranking</h2>
              <Link to="/leaderboard" className="fm-widget-more">
                Semua <ChevronRight size={13} />
              </Link>
            </div>
            <div className="fm-fifa-mini-list">
              {FIFA_RANKING.slice(0, 5).map((team) => {
                const iso = FIFA_ISO[team.name];
                return (
                  <div key={team.name} className="fm-fifa-mini-row">
                    <span className="fm-fifa-mini-rank tabular-nums">{team.rank}</span>
                    {iso ? (
                      <img
                        src={`https://flagcdn.com/w40/${iso}.png`}
                        alt=""
                        width={20}
                        height={14}
                        loading="lazy"
                        className="fm-fifa-mini-flag-img"
                      />
                    ) : (
                      <span className="fm-fifa-mini-flag" aria-hidden="true">{team.flag}</span>
                    )}
                    <span className="fm-fifa-mini-name">{team.name}</span>
                    <span className="fm-fifa-mini-pts tabular-nums">{team.points.toFixed(0)}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default Dashboard;
