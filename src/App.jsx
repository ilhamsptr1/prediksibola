import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { PredictionProvider } from './context/PredictionContext';
import { FavoritesProvider } from './context/FavoritesContext';
import Navbar from './components/Navbar';
import LiveTicker from './components/LiveTicker';
import Footer from './components/Footer';
import Dashboard from './pages/Dashboard';
import Standings from './pages/Standings';
import Leaderboard from './pages/Leaderboard';
import KnockoutBracket from './pages/KnockoutBracket';
import PredictionHistory from './pages/PredictionHistory';
import Stats from './pages/Stats';
import MatchDetail from './pages/MatchDetail';
import Favorites from './pages/Favorites';
import News from './pages/News';
import { SplashScreen } from '@capacitor/splash-screen';
import { Network } from '@capacitor/network';
import { WifiOff, AlertTriangle, RefreshCw } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--fm-bg, #000)',
            color: 'var(--fm-text, #fff)',
            fontFamily: 'var(--font-body, sans-serif)',
            gap: '12px',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <AlertTriangle size={36} color="#e53935" />
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Terjadi kesalahan</h2>
          <p style={{ color: 'var(--fm-text-2, #a3a3a3)', fontSize: '13px', maxWidth: '380px' }}>
            {this.state.error?.message || 'Halaman gagal dimuat.'}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
            className="btn-primary"
            style={{ marginTop: '8px' }}
          >
            <RefreshCw size={15} />
            Muat Ulang Halaman
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const hideSplash = async () => {
      try {
        if (window.Capacitor?.isNativePlatform()) {
          await SplashScreen.hide();
        }
      } catch {
        // ignore
      }
    };
    hideSplash();

    const checkNetwork = async () => {
      if (window.Capacitor?.isNativePlatform()) {
        const status = await Network.getStatus();
        setIsOffline(!status.connected);
      } else {
        setIsOffline(!navigator.onLine);
      }
    };
    checkNetwork();

    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    let networkListener;
    if (window.Capacitor?.isNativePlatform()) {
      Network.addListener('networkStatusChange', (status) => {
        setIsOffline(!status.connected);
      }).then((listener) => {
        networkListener = listener;
      });
    } else {
      window.addEventListener('offline', handleOffline);
      window.addEventListener('online', handleOnline);
    }

    return () => {
      if (networkListener) networkListener.remove();
      if (!window.Capacitor?.isNativePlatform()) {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('online', handleOnline);
      }
    };
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <FavoritesProvider>
          <PredictionProvider>
            <Router>
              <div className="app-wrapper">
                {isOffline && (
                  <div className="global-offline-banner" role="status">
                    <WifiOff size={15} />
                    <span>Anda sedang offline. Menampilkan data tersimpan.</span>
                  </div>
                )}
                <Navbar />
                <LiveTicker />
                <main className="container">
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/standings" element={<Standings />} />
                    <Route path="/leaderboard" element={<Leaderboard />} />
                    <Route path="/bracket" element={<KnockoutBracket />} />
                    <Route path="/stats" element={<Stats />} />
                    <Route path="/match/:matchId" element={<MatchDetail />} />
                    <Route path="/history" element={<PredictionHistory />} />
                    <Route path="/favorites" element={<Favorites />} />
                    <Route path="/news" element={<News />} />
                  </Routes>
                </main>
                <Footer />
              </div>
            </Router>
          </PredictionProvider>
        </FavoritesProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
