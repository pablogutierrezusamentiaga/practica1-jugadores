import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import ListadoPage from "./pages/ListadoPage.jsx";
import DetallePage from "./pages/DetallePage.jsx";
import FormularioPage from "./pages/FormularioPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<ListadoPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="jugadores/:id" element={<DetallePage />} />
        {/* Crear y editar exigen sesión: sin ella redirigen al login */}
        <Route
          path="jugadores/nuevo"
          element={
            <ProtectedRoute>
              <FormularioPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="jugadores/:id/editar"
          element={
            <ProtectedRoute>
              <FormularioPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
