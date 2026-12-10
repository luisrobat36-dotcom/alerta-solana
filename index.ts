import { registerRootComponent } from 'expo';
// Background task must be defined at module scope before the app renders.
import './src/background.ts';
import App from './App';

registerRootComponent(App);
