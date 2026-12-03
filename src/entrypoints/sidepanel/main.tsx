import { render } from 'preact';
import '@/ui/inspector.css';
import { App } from './App';

const root = document.getElementById('app');
if (root !== null) {
  render(<App />, root);
}
