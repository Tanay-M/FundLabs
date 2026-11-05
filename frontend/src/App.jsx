import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import LandingPage from './components/LandingPage';
import Dashboard from './components/Dashboard';
import PortfolioLab from './components/PortfolioLab';
import StockDesk from './components/StockDesk';


function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<LandingPage />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="portfolio-lab" element={<PortfolioLab />} />
        <Route path="stocks" element={<StockDesk />} />
      </Route>
    </Routes>
  );
}

export default App;
