import '@fontsource-variable/unbounded';
import './styles.css';
import { mountApp } from './ui/app';
import { must } from './ui/dom';

mountApp(must(document.getElementById('app'), '#app'));
