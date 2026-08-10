import { createBrowserRouter } from "react-router-dom";
import { AppShell } from "./AppShell";
import { TicketDetailPage } from "./pages/TicketDetailPage";
import { TicketListPage } from "./pages/TicketListPage";
import { UsersPage } from "./pages/UsersPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <TicketListPage /> },
      { path: "/tickets/:ticketId", element: <TicketDetailPage /> },
      { path: "/users", element: <UsersPage /> },
    ],
  },
]);
