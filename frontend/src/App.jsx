import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import LandingPage from './components/LandingPage';
import Dashboard from './components/Dashboard';
import CandlestickQuiz from './components/CandlestickQuiz';
import PortfolioLab from './components/PortfolioLab';


function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<LandingPage />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="quiz" element={<CandlestickQuiz />} />
        <Route path="portfolio-lab" element={<PortfolioLab />} />
      </Route>
    </Routes>
  );
}

export default App;
