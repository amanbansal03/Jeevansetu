import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import SOS from "./pages/SOS";
import TripTrack from "./pages/TripTrack";
import DispatcherDashboard from "./pages/DispatcherDashboard";
import HospitalConsole from "./pages/HospitalConsole";
import CoverageMap from "./pages/CoverageMap";
import DriverDashboard from "./pages/DriverDashboard";
import PatientDashboard from "./pages/PatientDashboard";
import OperatorDashboard from "./pages/OperatorDashboard";


export default function App() {
  return (
    <div className="min-h-screen bg-paper">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/coverage" element={<CoverageMap />} />

        <Route path="/sos" element={<ProtectedRoute roles={["patient", "caregiver"]}><SOS /></ProtectedRoute>} />
        <Route path="/trip/:id" element={<ProtectedRoute><TripTrack /></ProtectedRoute>} />

        <Route
          path="/dispatcher"
          element={<ProtectedRoute roles={["dispatcher", "admin"]}><DispatcherDashboard /></ProtectedRoute>}
        />
        <Route
          path="/hospital"
          element={<ProtectedRoute roles={["hospital", "admin"]}><HospitalConsole /></ProtectedRoute>}
        />
        <Route
  path="/driver"
  element={
    <ProtectedRoute roles={["driver"]}>
      <DriverDashboard />
    </ProtectedRoute>
  }
/>
<Route
  path="/patient"
  element={
    <ProtectedRoute roles={["patient"]}>
      <PatientDashboard />
    </ProtectedRoute>
  }
/>
 <Route
          path="/operator"
          element={
            <ProtectedRoute roles={["operator", "admin"]}>
              <OperatorDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<p className="mx-auto max-w-xl px-6 py-24 text-center text-ink/50">Page not found.</p>} />
      </Routes>
    </div>
  );
}
