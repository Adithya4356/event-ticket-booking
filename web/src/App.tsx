import { HashRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <div className="grid min-h-screen place-items-center text-sm text-slate-500">
          TicketDock is booting...
        </div>
      </HashRouter>
    </AuthProvider>
  );
}
