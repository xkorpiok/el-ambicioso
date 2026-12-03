import { createRoot } from 'react-dom/client';
import AmbiciosoGame from './components/AmbiciosoGame';
import '../css/app.css';

const app = document.getElementById('app');

if (!app) {
    throw new Error('No se encontró el elemento #app para montar El Ambicioso.');
}

createRoot(app).render(<AmbiciosoGame />);
