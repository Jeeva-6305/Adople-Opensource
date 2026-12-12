import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { Scrape } from './pages/Scrape';
import { Crawl } from './pages/Crawl';
import { Map } from './pages/Map';
import { BatchScrape } from './pages/BatchScrape';
import { Search } from './pages/Search';
import { Extract } from './pages/Extract';
import { History } from './pages/History';
import { ApiDocs } from './pages/ApiDocs';
import { Settings } from './pages/Settings';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/scrape" element={<Scrape />} />
            <Route path="/crawl" element={<Crawl />} />
            <Route path="/map" element={<Map />} />
            <Route path="/batch" element={<BatchScrape />} />
            <Route path="/search" element={<Search />} />
            <Route path="/extract" element={<Extract />} />
            <Route path="/history" element={<History />} />
            <Route path="/docs" element={<ApiDocs />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
