import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Signup } from "./pages/Signup";
import { Signin } from "./pages/Signin";
import { Dashboard } from "./pages/Dashboard";
import { SendMoney } from "./pages/SendMoney";
import { Me } from "./pages/Me";

import { getToken } from "./api";
import { Welcome } from "./pages/Welcome";

function ProtectedRoutes() {
    return getToken() ? <Outlet /> : <Navigate to="/signin" replace />;
}

export default function App() {
    return <BrowserRouter>
        <Routes>
            <Route path="/" element={<Welcome />} />
            <Route path="/signin" element={<Signin />} />
            <Route path="/signup" element={<Signup />} />
            <Route element={<ProtectedRoutes />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/send" element={<SendMoney />} />
                <Route path="/me" element={<Me />} />
            </Route>
            <Route path="*" element={<Navigate to={getToken() ? "/dashboard" : "/"} replace />} />
        </Routes>
    </BrowserRouter>;
}
