import React, { useState, useEffect, useCallback } from 'react';
import { X, Delete, Divide, Plus, Minus, Equal, X as MultiplyIcon } from 'lucide-react';

interface CalculatorProps {
  onClose: () => void;
}

const Calculator: React.FC<CalculatorProps> = ({ onClose }) => {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [isResult, setIsResult] = useState(false);

  // Safe evaluation function
  const calculate = (expr: string): string => {
    try {
      // Sanitize input: allow only numbers and operators
      const sanitized = expr.replace(/[^0-9+\-*/.]/g, '');
      if (!sanitized) return '0';
      
      // eslint-disable-next-line no-new-func
      const result = new Function('return ' + sanitized)();
      
      if (!isFinite(result) || isNaN(result)) return 'Error';
      
      // Format to avoid long decimals
      return String(Math.round(result * 100000000) / 100000000);
    } catch (e) {
      return 'Error';
    }
  };

  const handlePress = useCallback((val: string) => {
    setDisplay((prev) => {
      // Reset if we just showed a result and user types a number
      if (isResult && !['+', '-', '*', '/'].includes(val)) {
        setIsResult(false);
        setExpression(val);
        return val;
      }
      
      // Reset flag if continuing with operator
      if (isResult) setIsResult(false);

      const isOperator = ['+', '-', '*', '/'].includes(val);
      const lastChar = prev.slice(-1);
      const isLastOperator = ['+', '-', '*', '/'].includes(lastChar);

      // Prevent double operators
      if (isOperator && isLastOperator) {
        const newExpr = prev.slice(0, -1) + val;
        setExpression(newExpr);
        return newExpr;
      }

      // Initial state handling
      if (prev === '0' && !isOperator && val !== '.') {
        setExpression(val);
        return val;
      }

      const newExpr = prev + val;
      setExpression(newExpr);
      return newExpr;
    });
  }, [isResult]);

  const handleEqual = () => {
    const res = calculate(expression);
    setDisplay(res);
    setExpression(res);
    setIsResult(true);
  };

  const handleClear = () => {
    setDisplay('0');
    setExpression('');
    setIsResult(false);
  };

  const handleBackspace = () => {
    if (isResult) {
      handleClear();
      return;
    }
    setDisplay(prev => {
      if (prev.length <= 1 || prev === 'Error') {
        setExpression('');
        return '0';
      }
      const newVal = prev.slice(0, -1);
      setExpression(newVal);
      return newVal;
    });
  };

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      if (/[0-9.]/.test(key)) handlePress(key);
      if (['+', '-', '*', '/'].includes(key)) handlePress(key);
      if (key === 'Enter' || key === '=') { e.preventDefault(); handleEqual(); }
      if (key === 'Backspace') handleBackspace();
      if (key === 'Escape') onClose();
      if (key === 'c' || key === 'C') handleClear();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePress, expression, isResult, onClose]);

  const btnClass = "h-12 rounded-lg font-bold text-lg transition-all active:scale-95 flex items-center justify-center";
  const numClass = `${btnClass} bg-white/5 hover:bg-white/10 text-white`;
  const opClass = `${btnClass} bg-primary/20 hover:bg-primary/30 text-primary`;
  const actionClass = `${btnClass} bg-white/10 hover:bg-white/20 text-muted hover:text-white`;

  return (
    <div className="fixed bottom-24 right-6 w-80 bg-surface border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[60] animate-fade-in-up">
      {/* Header */}
      <div className="bg-black/20 p-3 flex justify-between items-center border-b border-white/5 cursor-move">
        <span className="text-xs font-bold text-muted uppercase tracking-wider pl-2">Calculator</span>
        <button onClick={onClose} className="p-1 text-muted hover:text-white rounded-md hover:bg-white/10">
          <X size={16} />
        </button>
      </div>

      {/* Display */}
      <div className="p-4 bg-black/40 text-right">
        <div className="text-3xl font-mono text-white tracking-wider overflow-x-auto scrollbar-hide whitespace-nowrap">
          {display}
        </div>
      </div>

      {/* Keypad */}
      <div className="p-4 grid grid-cols-4 gap-2">
        <button onClick={handleClear} className={`${actionClass} text-danger hover:text-danger`}>C</button>
        <button onClick={() => handlePress('/')} className={opClass}><Divide size={20}/></button>
        <button onClick={() => handlePress('*')} className={opClass}><MultiplyIcon size={20}/></button>
        <button onClick={handleBackspace} className={actionClass}><Delete size={20}/></button>

        <button onClick={() => handlePress('7')} className={numClass}>7</button>
        <button onClick={() => handlePress('8')} className={numClass}>8</button>
        <button onClick={() => handlePress('9')} className={numClass}>9</button>
        <button onClick={() => handlePress('-')} className={opClass}><Minus size={20}/></button>

        <button onClick={() => handlePress('4')} className={numClass}>4</button>
        <button onClick={() => handlePress('5')} className={numClass}>5</button>
        <button onClick={() => handlePress('6')} className={numClass}>6</button>
        <button onClick={() => handlePress('+')} className={opClass}><Plus size={20}/></button>

        <button onClick={() => handlePress('1')} className={numClass}>1</button>
        <button onClick={() => handlePress('2')} className={numClass}>2</button>
        <button onClick={() => handlePress('3')} className={numClass}>3</button>
        <button onClick={handleEqual} className={`${btnClass} row-span-2 bg-primary text-background hover:bg-primary/90 shadow-lg shadow-primary/20`}>
          <Equal size={24}/>
        </button>

        <button onClick={() => handlePress('0')} className={`${numClass} col-span-2`}>0</button>
        <button onClick={() => handlePress('.')} className={numClass}>.</button>
      </div>
    </div>
  );
};

export default Calculator;