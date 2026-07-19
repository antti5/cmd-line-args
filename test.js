import cmdLineArgs from './cmdLineArgs.js';

const args = cmdLineArgs('jgrep', 'JSON grep', [
   { name: 'pattern', positional: true },
   { name: 'file', positional: true, multiple: true },
   { name: 'foo', alias: 'f', type: Boolean },
   { name: 'bar', alias: 'b', type: Boolean }
]);

console.log(args);