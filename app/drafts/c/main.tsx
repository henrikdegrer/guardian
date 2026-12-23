import { createRoot } from 'react-dom/client';
import '../kit/theme.css';
import './style.css';
import { Frame } from '../kit/Frame';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<Frame draft="c" name="Plan and Music"><App /></Frame>);
