import { Routes, Route } from 'react-router'
import { Toaster } from 'sonner'
import Layout from './components/Layout'
import Home from './pages/Home'
import Submissions from './pages/Submissions'
import ProductData from './pages/ProductData'
import MarketSurvey from './pages/MarketSurvey'
import AIAssistant from './pages/AIAssistant'

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/submissions" element={<Submissions />} />
          <Route path="/product-data" element={<ProductData />} />
          <Route path="/market-survey" element={<MarketSurvey />} />
          <Route path="/ai-assistant" element={<AIAssistant />} />
        </Route>
      </Routes>
      <Toaster position="top-center" richColors closeButton />
    </>
  )
}
