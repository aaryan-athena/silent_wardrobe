import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import StudioLayout from './studio/StudioLayout';
import Dashboard from './studio/Dashboard';
import Pieces from './studio/Pieces';
import PieceDetail from './studio/PieceDetail';
import PieceForm from './studio/PieceForm';
import Clients from './studio/Clients';
import ClientDetail from './studio/ClientDetail';
import Requests from './studio/Requests';
import RequestDetail from './studio/RequestDetail';
import Bookings from './studio/Bookings';
import Care from './studio/Care';
import Schedule from './studio/Schedule';
import Impact from './studio/Impact';
import Settings from './studio/Settings';
import Access from './salon/Access';
import SalonLayout from './salon/SalonLayout';
import SalonHome from './salon/SalonHome';
import NewRequest from './salon/NewRequest';
import Occasion from './salon/Occasion';
import Selection from './salon/Selection';
import Wardrobe from './salon/Wardrobe';
import Privacy from './salon/Privacy';
import Updates from './salon/Updates';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/join" element={<Login register />} />

        <Route path="/studio" element={<StudioLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="pieces" element={<Pieces />} />
          <Route path="pieces/new" element={<PieceForm />} />
          <Route path="pieces/:id" element={<PieceDetail />} />
          <Route path="pieces/:id/edit" element={<PieceForm />} />
          <Route path="clients" element={<Clients />} />
          <Route path="clients/:id" element={<ClientDetail />} />
          <Route path="requests" element={<Requests />} />
          <Route path="requests/:id" element={<RequestDetail />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="care" element={<Care />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="impact" element={<Impact />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        <Route path="/p/:token" element={<Access />} />
        <Route path="/salon" element={<SalonLayout />}>
          <Route index element={<SalonHome />} />
          <Route path="request" element={<NewRequest />} />
          <Route path="occasions/:id" element={<Occasion />} />
          <Route path="selection/:id" element={<Selection />} />
          <Route path="wardrobe" element={<Wardrobe />} />
          <Route path="updates" element={<Updates />} />
          <Route path="privacy" element={<Privacy />} />
        </Route>

        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
