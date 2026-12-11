// src/app/admin/layout.js

import AdminLayoutClient from "@/components/layouts/adminLayoutClient/page.jsx";
import { AuthProvider } from "@/context/AuthContext.js";
import { NOME_LOJA } from "@/config/marca.js";

export const metadata = {
    title: {
        default: "Painel Administrativo",
        template: "%s | " + NOME_LOJA,
    },
    description: "Sistema de gestão de pedidos e cardápio da marmitaria.",
};

export default function AdminLayout({ children }) {
    return (
        <AuthProvider>
            <AdminLayoutClient>
                {children}
            </AdminLayoutClient>
        </AuthProvider>
    );
}
