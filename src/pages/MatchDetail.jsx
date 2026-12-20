import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { usePredictions } from "../context/PredictionContext";
import { useFavorites } from "../context/FavoritesContext";
import { useMatches } from "../hooks/useMatches";
import { generateMatchStats } from "../services/footballApi";
import teamRatingsData from "../data/teamRatings.json";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  Cell, PieChart, Pie, Tooltip, BarChart, Bar, XAxis, YAxis, ReferenceLine
} from "recharts";
import {
  ArrowLeft, Cpu, Users, BarChart2, Calendar,
  MapPin, Clock, CheckCircle, Zap, Shield, Swords, Star, Activity, Share2
} from "lucide-react";
import { Share } from '@capacitor/share';
import { fetchMatchLineups, getRatingColor } from "../services/lineupService";
import { FotMobPlayerNode, FotMobBenchItem } from "../components/LineupModal";
import "../components/LineupModal.css";
import "./MatchDetail.css";

/* ─── helpers ─── */
let userApiKey = import.meta.env.VITE_FOOTBALL_API_KEY;
const FALLBACK_KEY = '4eda5db232484db3b743c1544bf90b86';
let API_KEY = (!userApiKey || userApiKey.trim().length < 10) ? FALLBACK_KEY : userApiKey.trim();

const TABS = ["Overview", "Lineup", "H2H", "Statistik"];

const ProbDonut = ({ home, draw, away, homeTeam, awayTeam }) => {
  const data = [
    { name: homeTeam, value: home, color: "#22c55e" },
    { name: "Seri",    value: draw,  color: "#64748b" },
    { name: awayTeam, value: away, color: "#ef4444" },
  ];
  return (
    <div className="donut-wrapper">
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={data} dataKey="value" innerRadius={52} outerRadius={80} paddingAngle={3} startAngle={90} endAngle={-270}>
            {data.map((entry, i) => <Cell key={i} fill={entry.color} />)}
          </Pie>
          <Tooltip formatter={(v) => `${v}%`} contentStyle={{ background:"#0f1117", border:"1px solid rgba(255,255,255,0.1)", borderRadius:"10px", color:"#fff", fontSize:"0.82rem" }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-labels">
        {data.map((d,i) => (
          <div key={i} className="donut-label">
            <span className="donut-dot" style={{ background: d.color }} />
            <span className="donut-name">{d.name}</span>
            <span className="donut-val">{d.value}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const RadarComp = ({ homeTeam, awayTeam }) => {
  const homeRating = teamRatingsData[homeTeam.name] || teamRatingsData[homeTeam.shortName] || {};
  const awayRating = teamRatingsData[awayTeam.name] || teamRatingsData[awayTeam.shortName] || {};
  const data = [
    { attr: "Serangan",  home: homeRating.attack  || homeTeam.att || 70, away: awayRating.attack  || awayTeam.att || 70 },
    { attr: "Pertahanan",home: homeRating.defense  || homeTeam.def || 70, away: awayRating.defense || awayTeam.def || 70 },
    { attr: "Penguasaan",home: homeRating.possession || Math.round((homeRating.attack||70)*0.6+20), away: awayRating.possession || Math.round((awayRating.attack||70)*0.6+20) },
    { attr: "Kecepatan", home: homeRating.pace    || Math.round((homeRating.attack||70)*0.7+25), away: awayRating.pace    || Math.round((awayRating.attack||70)*0.7+25) },
    { attr: "Fisik",     home: homeRating.physical || Math.round((homeRating.defense||70)*0.5+45), away: awayRating.physical || Math.round((awayRating.defense||70)*0.5+45) },
    { attr: "Mental",    home: homeRating.mental   || Math.round(((homeRating.attack||70)+(homeRating.defense||70))/2), away: awayRating.mental || Math.round(((awayRating.attack||70)+(awayRating.defense||70))/2) },
  ];
  return (
    <div className="radar-wrapper">
      <ResponsiveContainer width="100%" height={260}>
        <RadarChart data={data} margin={{ top: 8, right: 32, bottom: 8, left: 32 }}>
          <PolarGrid stroke="rgba(255,255,255,0.08)" />
          <PolarAngleAxis dataKey="attr" tick={{ fill:"rgba(255,255,255,0.5)", fontSize:11 }} />
          <Radar name={homeTeam.shortName||homeTeam.name} dataKey="home" stroke="#22c55e" fill="#22c55e" fillOpacity={0.18} strokeWidth={2} />
          <Radar name={awayTeam.shortName||awayTeam.name} dataKey="away" stroke="#ef4444" fill="#ef4444" fillOpacity={0.18} strokeWidth={2} />
          <Tooltip contentStyle={{ background:"#0f1117", border:"1px solid rgba(255,255,255,0.1)", borderRadius:"10px", color:"#fff", fontSize:"0.82rem" }} />
        </RadarChart>
      </ResponsiveContainer>
      <div className="radar-legend">
        <span><span className="radar-dot green"/>  {homeTeam.shortName||homeTeam.name}</span>
        <span><span className="radar-dot red"/> {awayTeam.shortName||awayTeam.name}</span>
      </div>
    </div>
  );
};

/* ─── Live Attack Momentum Component ─── */
const LiveAttackMomentum = ({ match, homeRating, awayRating }) => {
  const [data, setData] = useState([]);

  useEffect(() => {
    const strengthDiff = (homeRating - awayRating) / 100;
    let currentMinute = 90;
    if (match.status === 'LIVE') {
      currentMinute = match.minute || Math.floor(Math.random() * 80) + 10;
    } else if (match.status === 'SCHEDULED' || match.status === 'TIMED') {
      currentMinute = 0;
    }

    const arr = [];
    let prevVal = 0;
    for (let i = 1; i <= currentMinute; i++) {
      const drift = strengthDiff * 10;
      let change = (Math.random() - 0.5) * 60 + drift;
      let newVal = prevVal * 0.3 + change;
      
      if (Math.random() > 0.85) {
        newVal += (Math.random() > 0.5 ? 40 : -40);
      }
      
      newVal = Math.max(-100, Math.min(100, newVal));
      
      arr.push({
        minute: i,
        value: Math.round(newVal)
      });
      prevVal = newVal;
    }
    setData(arr);
  }, [match, homeRating, awayRating]);

  if (data.length === 0) {
    return (
      <div className="momentum-empty" style={{ padding:"2rem", textAlign:"center" }}>
        <Activity size={24} style={{ color:"rgba(255,255,255,0.2)", marginBottom:"10px" }} />
        <p style={{ color:"var(--text-muted)", fontSize:"12px" }}>Grafik momentum belum tersedia untuk pertandingan ini.</p>
      </div>
    );
  }

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const val = payload[0].value;
      const team = val > 0 ? match.homeTeam.shortName || match.homeTeam.name : match.awayTeam.shortName || match.awayTeam.name;
      const intensity = Math.abs(val);
      let label = "Tekanan Ringan";
      if (intensity > 70) label = "Serangan Berbahaya";
      else if (intensity > 40) label = "Tekanan Kuat";
      
      return (
        <div style={{ background: "#0f1117", border: "1px solid rgba(255,255,255,0.1)", padding: "8px 12px", borderRadius: "8px", fontSize: "12px", color: "#fff", boxShadow: "0 4px 12px rgba(0,0,0,0.5)" }}>
          <div style={{ fontWeight: 700, color: val > 0 ? "#22c55e" : "#ef4444", marginBottom: "4px", display: "flex", alignItems: "center", gap: "6px" }}>
            <Activity size={12} /> {team} ({label})
          </div>
          <div style={{ color: "rgba(255,255,255,0.6)" }}>Menit ke-{payload[0].payload.minute}</div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="momentum-chart-wrapper" style={{ marginTop: "1rem" }}>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: 5 }} barCategoryGap="5%">
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" strokeWidth={1} />
          <XAxis dataKey="minute" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }} axisLine={false} tickLine={false} tickCount={10} minTickGap={20} />
          <YAxis domain={[-100, 100]} hide={true} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
          <Bar dataKey="value" radius={[2, 2, 2, 2]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.value > 0 ? "#22c55e" : "#ef4444"} fillOpacity={Math.abs(entry.value)/100 * 0.6 + 0.4} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "rgba(255,255,255,0.4)", padding: "4px 10px 0" }}>
        <span>0'</span>
        <span>HT</span>
        <span>90'</span>
      </div>
    </div>
  );
};

/* ─── Main Component ─── */
const MatchDetail = () => {
  const { matchId } = useParams();
  const navigate    = useNavigate();
  const { selectedLeagueCode, generateAIPrediction, getPredictionForMatch } = usePredictions();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { matches, loading } = useMatches(selectedLeagueCode);

  const match = matches.find(m => m.id === matchId);
  const favorited = match ? isFavorite(match.id) : false;

  const [activeTab,    setActiveTab]    = useState("Overview");
  const [isPredicting, setIsPredicting] = useState(false);
  const [matchStats,   setMatchStats]   = useState(null);
  const [lineupData,   setLineupData]   = useState({ home: null, away: null });
  const [squadLoading, setSquadLoading] = useState(false);
  const [h2hData,      setH2hData]      = useState(null);
  const [h2hLoading,   setH2hLoading]   = useState(false);

  const pred = match ? getPredictionForMatch(match.id) : null;

  // Generate stats on mount
  useEffect(() => {
    if (match && !matchStats) {
      setMatchStats(generateMatchStats(match.homeTeam, match.awayTeam));
    }
  }, [match]);

  // Fetch LIVE H2H from API when H2H tab opened
  useEffect(() => {
    if (activeTab !== "H2H" || !match || h2hData !== null) return;
    setH2hLoading(true);
    const fetchH2H = async () => {
      try {
        const isNative = window.Capacitor?.isNativePlatform();
        const base = isNative ? 'https://api.football-data.org/v4' : '/api/football-data/v4';
        const res = await fetch(`${base}/matches/${match.id}/head2head?limit=10`, {
          headers: { 'X-Auth-Token': API_KEY }
        });
        if (!res.ok) throw new Error('API error');
        const data = await res.json();
        const parsed = (data.matches || []).map(m => ({
          date: m.utcDate,
          homeTeam: m.homeTeam.name,
          awayTeam: m.awayTeam.name,
          homeScore: m.score?.fullTime?.home ?? '?',
          awayScore: m.score?.fullTime?.away ?? '?',
          competition: m.competition?.name || '',
        }));
        setH2hData(parsed);
      } catch (e) {
        // Fallback ke data lokal
        setH2hData(matchStats?.h2h || []);
      } finally {
        setH2hLoading(false);
      }
    };
    fetchH2H();
  }, [activeTab, match, h2hData, matchStats]);

  // Fetch lineup when switching to Lineup tab
  useEffect(() => {
    if (activeTab !== "Lineup" || !match) return;
    if (lineupData.home || lineupData.away) return;
    setSquadLoading(true);
    fetchMatchLineups(match).then((res) => {
      setLineupData(res);
      setSquadLoading(false);
    });
  }, [activeTab, match, lineupData]);

  const handlePredict = async () => {
    if (!match) return;
    setIsPredicting(true);
    await new Promise(r => setTimeout(r, 900));
    await generateAIPrediction(match);
    setIsPredicting(false);
  };

  const handleShare = async () => {
    if (!pred || !match) return;
    const homeName = match.homeTeam.name;
    const awayName = match.awayTeam.name;
    const text = `🤖 Prediksi Bola AI\n\n⚽ ${homeName} ${pred.homeScore} - ${pred.awayScore} ${awayName}\n\n📊 Peluang Menang:\n${homeName}: ${pred.probabilities.home}%\nSeri: ${pred.probabilities.draw}%\n${awayName}: ${pred.probabilities.away}%\n\nDibuat otomatis oleh PrediksiBola AI 🚀`;
    
    try {
      if (window.Capacitor?.isNativePlatform()) {
        await Share.share({
          title: 'Prediksi Bola AI',
          text: text,
          dialogTitle: 'Bagikan Prediksi',
        });
      } else {
        // Fallback for web
        if (navigator.share) {
          await navigator.share({ title: 'Prediksi Bola AI', text });
        } else {
          navigator.clipboard.writeText(text);
          alert('Teks disalin ke clipboard!');
        }
      }
    } catch (e) {
      console.log('Error sharing', e);
    }
  };

  if (loading) return (
    <div className="match-detail-loading">
      <div className="loading-spinner" />
      <p>Memuat data pertandingan...</p>
    </div>
  );

  if (!match) return (
    <div className="match-detail-notfound">
      <h2>Pertandingan tidak ditemukan</h2>
      <button className="back-btn" onClick={() => navigate(-1)}><ArrowLeft size={16}/> Kembali</button>
    </div>
  );

  const matchDate = new Date(match.date).toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta"
  });

  const isFinished = match.status === "FINISHED";
  const isLive     = match.status === "LIVE";
  const canPredict = match.status === "SCHEDULED";

  return (
    <div className="match-detail animate-fade-in">
      <div className="md-top-bar">
        <button type="button" className="md-back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> <span>Kembali</span>
        </button>
        <button
          type="button"
          className={`md-fav-toggle${favorited ? " active" : ""}`}
          onClick={() => toggleFavorite(match)}
        >
          <Star size={14} fill={favorited ? "currentColor" : "none"} />
          <span>{favorited ? "Tersimpan" : "Favorit"}</span>
        </button>
      </div>

      {/* ── Hero Section ── */}
      <div className={`md-hero glass-card ${isLive ? "hero-live" : ""}`}>
        {isLive && <div className="hero-live-pulse" />}

        <div className="md-meta">
          <span className="md-league">{match.group}</span>
          {match.matchday && <span className="md-md">Matchday {match.matchday}</span>}
          {isLive  && <div className="md-badge live"><Zap size={11} /> LIVE</div>}
          {isFinished && <div className="md-badge finished"><CheckCircle size={11} /> Selesai</div>}
          {canPredict && <div className="md-badge upcoming"><Clock size={11} /> Akan Datang</div>}
        </div>

        {/* ── Teams Score ── */}
        <div className="md-teams">
          <div className="md-team home">
            {match.homeTeam.crest && <img src={match.homeTeam.crest} alt="" className="md-crest" />}
            <span className="md-team-name">{match.homeTeam.name}</span>
          </div>

          <div className="md-score-block">
            {(isFinished || isLive) ? (
              <div className="md-score">
                <span className="md-goal">{match.score.home ?? "?"}</span>
                <span className="md-dash">:</span>
                <span className="md-goal">{match.score.away ?? "?"}</span>
              </div>
            ) : (
              <div className="md-vs">VS</div>
            )}
            <div className="md-date-info">
              <Calendar size={13} /> <span>{matchDate}</span>
            </div>
            {match.venue && (
              <div className="md-venue">
                <MapPin size={12} /> <span>{match.venue}</span>
              </div>
            )}
          </div>

          <div className="md-team away">
            {match.awayTeam.crest && <img src={match.awayTeam.crest} alt="" className="md-crest" />}
            <span className="md-team-name">{match.awayTeam.name}</span>
          </div>
        </div>

        {/* ── AI Predict Button ── */}
        {!pred && (
          <button
            className={`md-predict-btn btn-primary ${isPredicting ? "loading" : ""}`}
            onClick={handlePredict}
            disabled={isPredicting}
          >
            {isPredicting ? (
              <><span className="btn-spinner" /> Menganalisis...</>
            ) : (
              <><Cpu size={16} /> Generate Prediksi AI</>
            )}
          </button>
        )}

        {/* ── AI Prediction Result (mini banner) ── */}
        {pred && (
          <div className="md-pred-banner">
            <div className="pred-banner-info">
              <Star size={14} className="pred-star" />
              <span>AI Prediksi:</span>
              <strong>{match.homeTeam.shortName || match.homeTeam.name} {pred.homeScore} – {pred.awayScore} {match.awayTeam.shortName || match.awayTeam.name}</strong>
              <span className="pred-conf">({pred.probabilities?.home}% / {pred.probabilities?.draw}% / {pred.probabilities?.away}%)</span>
            </div>
            <button className="md-share-btn" onClick={handleShare} title="Bagikan ke WhatsApp/IG">
              <Share2 size={16} />
              <span>Bagikan</span>
            </button>
          </div>
        )}
      </div>

      {/* ── Tabs ── */}
      <div className="md-tabs">
        {TABS.map(t => (
          <button
            key={t}
            className={`md-tab ${activeTab === t ? "active" : ""}`}
            onClick={() => setActiveTab(t)}
          >
            {t === "Overview"   && <BarChart2 size={15} />}
            {t === "Lineup"     && <Users size={15} />}
            {t === "H2H"        && <Swords size={15} />}
            {t === "Statistik"  && <Shield size={15} />}
            <span>{t}</span>
          </button>
        ))}
      </div>

      {/* ── Tab Content ── */}
      <div className="md-tab-content">

        {/* OVERVIEW TAB */}
        {activeTab === "Overview" && (
          <div className="tab-overview">
            {/* Probability Donut */}
            {pred && (
              <div className="overview-card glass-card">
                <h3 className="overview-title"><Cpu size={16} /> Probabilitas AI</h3>
                <ProbDonut
                  home={pred.probabilities?.home || 0}
                  draw={pred.probabilities?.draw || 0}
                  away={pred.probabilities?.away || 0}
                  homeTeam={match.homeTeam.shortName || match.homeTeam.name}
                  awayTeam={match.awayTeam.shortName || match.awayTeam.name}
                />
                <div className="pred-score-display">
                  <span>Prediksi Skor:</span>
                  <strong>{pred.homeScore} – {pred.awayScore}</strong>
                </div>
              </div>
            )}

            {!pred && (
              <div className="overview-card glass-card no-pred">
                <Cpu size={32} style={{ color:"rgba(255,255,255,0.15)", marginBottom:"0.75rem" }} />
                <p>Klik "Generate Prediksi AI" di atas untuk melihat analisis probabilitas.</p>
              </div>
            )}

            {/* Probability Bar */}
            {pred && (
              <div className="overview-card glass-card">
                <h3 className="overview-title"><BarChart2 size={16} /> Perbandingan Peluang</h3>
                <div className="prob-bar-block">
                  <div className="prob-bar-row">
                    <span className="prob-team">{match.homeTeam.shortName || match.homeTeam.name}</span>
                    <div className="prob-bar">
                      <div className="prob-fill home" style={{ width:`${pred.probabilities?.home}%` }}>
                        <span>{pred.probabilities?.home}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="prob-bar-row">
                    <span className="prob-team">Seri</span>
                    <div className="prob-bar">
                      <div className="prob-fill draw" style={{ width:`${pred.probabilities?.draw}%` }}>
                        <span>{pred.probabilities?.draw}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="prob-bar-row">
                    <span className="prob-team">{match.awayTeam.shortName || match.awayTeam.name}</span>
                    <div className="prob-bar">
                      <div className="prob-fill away" style={{ width:`${pred.probabilities?.away}%` }}>
                        <span>{pred.probabilities?.away}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Live Attack Momentum */}
            {(isLive || isFinished) && (
              <div className="overview-card glass-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                  <h3 className="overview-title" style={{ marginBottom: 0 }}><Activity size={16} /> Live Attack Momentum</h3>
                  {isLive && <span style={{ display:"inline-flex", alignItems:"center", gap:"4px", fontSize:"10px", color:"#FF6B6B", fontWeight:700, padding:"2px 8px", background:"rgba(255,60,60,0.1)", borderRadius:"4px" }}><span className="live-dot" style={{width:"6px",height:"6px",background:"#FF6B6B",borderRadius:"50%",display:"inline-block"}}/> LIVE</span>}
                </div>
                <LiveAttackMomentum 
                  match={match} 
                  homeRating={teamRatingsData[match.homeTeam.name]?.attack || 70} 
                  awayRating={teamRatingsData[match.awayTeam.name]?.attack || 70} 
                />
              </div>
            )}

            {/* Over/Under */}
            {matchStats && (
              <div className="overview-card glass-card">
                <h3 className="overview-title"><BarChart2 size={15} /> Over / Under 2.5</h3>
                <div className="ou-block">
                  <div className="ou-item over">
                    <span className="ou-pct">{matchStats.overUnder?.over25}%</span>
                    <span className="ou-lbl">Over 2.5</span>
                  </div>
                  <div className="ou-divider" />
                  <div className="ou-item under">
                    <span className="ou-pct">{matchStats.overUnder?.under25}%</span>
                    <span className="ou-lbl">Under 2.5</span>
                  </div>
                </div>
              </div>
            )}

            {/* Odds */}
            {matchStats && (
              <div className="overview-card glass-card">
                <h3 className="overview-title"><Activity size={15} /> Rasio Peluang</h3>
                <div className="odds-row">
                  <div className="odds-box home">
                    <span className="odds-lbl">{match.homeTeam.shortName || match.homeTeam.name}</span>
                    <span className="odds-val">{matchStats.odds?.home}</span>
                  </div>
                  <div className="odds-box draw">
                    <span className="odds-lbl">Seri</span>
                    <span className="odds-val">{matchStats.odds?.draw}</span>
                  </div>
                  <div className="odds-box away">
                    <span className="odds-lbl">{match.awayTeam.shortName || match.awayTeam.name}</span>
                    <span className="odds-val">{matchStats.odds?.away}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* LINEUP TAB */}
        {activeTab === "Lineup" && (
          <div className="tab-lineup">
            {squadLoading && (
              <div className="squad-loading">
                <div className="loading-spinner" />
                <p>Memuat susunan pemain &amp; formasi...</p>
              </div>
            )}
            {!squadLoading && !lineupData.home && !lineupData.away && (
              <div className="squad-empty glass-card">
                <Users size={40} style={{ color:"rgba(255,255,255,0.15)" }} />
                <p>Data susunan pemain belum tersedia untuk pertandingan ini.</p>
              </div>
            )}
            {!squadLoading && (lineupData.home || lineupData.away) && (
              <div className="md-fotmob-lineup-wrap">
                {/* Status Banner */}
                <div className="md-lineup-status-bar glass-card">
                  <span className="md-lineup-status-title">
                    Susunan Pemain {lineupData.home?.isConfirmed || lineupData.away?.isConfirmed ? "Resmi (Confirmed XI)" : "Prediksi (Probable XI)"}
                  </span>
                  <span className={`fm-status-pill ${(lineupData.home?.isConfirmed || lineupData.away?.isConfirmed) ? "fm-status-pill--confirmed" : "fm-status-pill--probable"}`}>
                    {(lineupData.home?.isConfirmed || lineupData.away?.isConfirmed) ? "Starting XI Resmi" : "Formasi Skuad Utama"}
                  </span>
                </div>

                {/* FotMob Dual-Half Vertical Pitch */}
                <div className="fm-dual-pitch-card" style={{ width: "100%", margin: "0 auto" }}>
                  {lineupData.home && (
                    <div className="fm-team-bar fm-team-bar--top">
                      <div className="fm-team-bar__left">
                        {match.homeTeam.crest && <img src={match.homeTeam.crest} alt="" className="fm-team-bar__crest" />}
                        <span className="fm-team-bar__name">{match.homeTeam.shortName || match.homeTeam.name}</span>
                      </div>
                      <div className="fm-team-bar__right">
                        {lineupData.home.avgRating && (
                          <span className="fm-team-bar__rating" style={{ backgroundColor: getRatingColor(lineupData.home.avgRating) }}>
                            ★ {lineupData.home.avgRating}
                          </span>
                        )}
                        <span className="fm-team-bar__formation">{lineupData.home.formation}</span>
                      </div>
                    </div>
                  )}

                  <div className="fm-pitch-surface fm-pitch-surface--dual">
                    <div className="fm-marking fm-marking--penalty-top" />
                    <div className="fm-marking fm-marking--goal-top" />
                    <div className="fm-marking fm-marking--arc-top" />
                    <div className="fm-marking fm-marking--halfway" />
                    <div className="fm-marking fm-marking--center-circle" />
                    <div className="fm-marking fm-marking--center-spot" />
                    <div className="fm-marking fm-marking--arc-bottom" />
                    <div className="fm-marking fm-marking--penalty-bottom" />
                    <div className="fm-marking fm-marking--goal-bottom" />

                    {lineupData.home && (
                      <div className="fm-half fm-half--home">
                        {lineupData.home.rows.map((row, rIdx) => (
                          <div key={`md-h-${rIdx}`} className="fm-pitch-row">
                            {row.map(player => (
                              <FotMobPlayerNode key={player.id} player={player} side="home" />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {lineupData.away && (
                      <div className="fm-half fm-half--away">
                        {[...lineupData.away.rows].reverse().map((row, rIdx) => (
                          <div key={`md-a-${rIdx}`} className="fm-pitch-row">
                            {row.map(player => (
                              <FotMobPlayerNode key={player.id} player={player} side="away" />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {lineupData.away && (
                    <div className="fm-team-bar fm-team-bar--bottom">
                      <div className="fm-team-bar__left">
                        {match.awayTeam.crest && <img src={match.awayTeam.crest} alt="" className="fm-team-bar__crest" />}
                        <span className="fm-team-bar__name">{match.awayTeam.shortName || match.awayTeam.name}</span>
                      </div>
                      <div className="fm-team-bar__right">
                        {lineupData.away.avgRating && (
                          <span className="fm-team-bar__rating" style={{ backgroundColor: getRatingColor(lineupData.away.avgRating) }}>
                            ★ {lineupData.away.avgRating}
                          </span>
                        )}
                        <span className="fm-team-bar__formation">{lineupData.away.formation}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Coaches Card */}
                {(lineupData.home?.coach || lineupData.away?.coach) && (
                  <div className="fm-section-card" style={{ width: "100%", margin: "0.85rem auto 0" }}>
                    <div className="fm-section-header">Pelatih (Manager)</div>
                    <div className="fm-coaches-grid">
                      <div className="fm-coach-box">
                        <span className="fm-coach-team">{match.homeTeam.shortName || match.homeTeam.name}</span>
                        <span className="fm-coach-name">{lineupData.home?.coach || "Belum diumumkan"}</span>
                      </div>
                      <div className="fm-coach-box fm-coach-box--right">
                        <span className="fm-coach-team">{match.awayTeam.shortName || match.awayTeam.name}</span>
                        <span className="fm-coach-name">{lineupData.away?.coach || "Belum diumumkan"}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bench / Substitutes Card */}
                {(lineupData.home?.bench?.length > 0 || lineupData.away?.bench?.length > 0) && (
                  <div className="fm-section-card" style={{ width: "100%", margin: "0.85rem auto 0" }}>
                    <div className="fm-section-header">Pemain Cadangan (Substitutes)</div>
                    <div className="fm-bench-dual-grid">
                      {lineupData.home?.bench?.length > 0 && (
                        <div className="fm-bench-col">
                          <div className="fm-bench-col__title">
                            {match.homeTeam.crest && <img src={match.homeTeam.crest} alt="" />}
                            <span>{match.homeTeam.shortName || match.homeTeam.name}</span>
                          </div>
                          {lineupData.home.bench.map(p => (
                            <FotMobBenchItem key={p.id} player={p} side="home" />
                          ))}
                        </div>
                      )}
                      {lineupData.away?.bench?.length > 0 && (
                        <div className="fm-bench-col">
                          <div className="fm-bench-col__title">
                            {match.awayTeam.crest && <img src={match.awayTeam.crest} alt="" />}
                            <span>{match.awayTeam.shortName || match.awayTeam.name}</span>
                          </div>
                          {lineupData.away.bench.map(p => (
                            <FotMobBenchItem key={p.id} player={p} side="away" />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* H2H TAB */}
        {activeTab === "H2H" && (
          <div className="tab-h2h">
            {h2hLoading && (
              <div className="squad-loading">
                <div className="loading-spinner" />
                <p>Mengambil data pertemuan...</p>
              </div>
            )}
            {!h2hLoading && h2hData !== null && h2hData.length > 0 && (
              <>
                <div className="h2h-header-info glass-card">
                  <span>{h2hData.length} pertemuan terakhir</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    {match.homeTeam.shortName || match.homeTeam.name} vs {match.awayTeam.shortName || match.awayTeam.name}
                  </span>
                </div>
                {h2hData.map((h, i) => {
                  const d = new Date(h.date);
                  const dateStr = isNaN(d) ? h.date : d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
                  const homeWon = h.homeScore > h.awayScore;
                  const awayWon = h.awayScore > h.homeScore;
                  return (
                    <div key={i} className="h2h-row glass-card">
                      <span className="h2h-date">{dateStr}</span>
                      <div className="h2h-match">
                        <span className={`h2h-team ${homeWon ? 'h2h-winner' : ''}`}>{h.homeTeam}</span>
                        <div className="h2h-score-box">
                          <span className={homeWon ? 'h2h-score-win' : ''}>{h.homeScore}</span>
                          <span className="h2h-dash">:</span>
                          <span className={awayWon ? 'h2h-score-win' : ''}>{h.awayScore}</span>
                        </div>
                        <span className={`h2h-team away ${awayWon ? 'h2h-winner' : ''}`}>{h.awayTeam}</span>
                      </div>
                      <span className="h2h-comp">{h.competition}</span>
                    </div>
                  );
                })}
              </>
            )}
            {!h2hLoading && h2hData !== null && h2hData.length === 0 && (
              <div className="squad-empty glass-card">
                <Users size={32} style={{ opacity: 0.3 }} />
                <p>Belum ada data pertemuan sebelumnya antara kedua tim ini.</p>
              </div>
            )}
            {!h2hLoading && h2hData === null && (
              <div className="squad-empty glass-card">
                <p>Gagal memuat data H2H.</p>
              </div>
            )}
          </div>
        )}

        {/* STATISTIK TAB — Radar Chart */}
        {activeTab === "Statistik" && (
          <div className="tab-stats">
            <div className="overview-card glass-card">
              <h3 className="overview-title"><Shield size={16} /> Perbandingan Kekuatan Tim</h3>
              <RadarComp homeTeam={match.homeTeam} awayTeam={match.awayTeam} />
            </div>

            {matchStats && (
              <div className="overview-card glass-card">
                <h3 className="overview-title"><BarChart2 size={15} /> Form 5 Pertandingan Terakhir</h3>
                <div className="form-compare">
                  <div className="form-side">
                    {match.homeTeam.crest && <img src={match.homeTeam.crest} alt="" className="form-crest" />}
                    <div className="form-badges-row">
                      {(matchStats.form?.home || []).map((f, i) => (
                        <span key={i} className={`form-badge form-${f}`}>{f}</span>
                      ))}
                    </div>
                  </div>
                  <div className="form-vs">Form</div>
                  <div className="form-side away">
                    <div className="form-badges-row">
                      {(matchStats.form?.away || []).map((f, i) => (
                        <span key={i} className={`form-badge form-${f}`}>{f}</span>
                      ))}
                    </div>
                    {match.awayTeam.crest && <img src={match.awayTeam.crest} alt="" className="form-crest" />}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchDetail;
