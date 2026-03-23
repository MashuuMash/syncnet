import { Ghost, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-cyber-bg transition-colors p-4">
      <div className="scanline" />
      
      <div className="relative mb-8">
        <Ghost size={120} className="text-primary animate-bounce opacity-20" />
        <h1 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-9xl font-black text-primary/10">404</h1>
      </div>

      <div className="text-center space-y-4 relative z-10">
        <h2 className="text-3xl font-bold dark:text-white uppercase tracking-widest">
          Signal Lost in Space
        </h2>
        <p className="text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
          The node you are looking for has been disconnected or moved to another dimension.
        </p>
        
        <Link 
          to="/" 
          className="inline-flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-full font-bold shadow-lg shadow-primary/30 hover:scale-105 transition-transform mt-6"
        >
          <Home size={18} /> Back to Dashboard
        </Link>
      </div>
    </div>
  );
}