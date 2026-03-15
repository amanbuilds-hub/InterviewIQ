import { useEffect, useMemo, useRef, useState } from 'react';

export function useSpeechRecognition({ onTranscript }) {
  const [isListening, setIsListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);

  const SpeechRecognition = useMemo(
    () =>
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null,
    []
  );

  useEffect(() => {
    setSupported(Boolean(SpeechRecognition));
  }, [SpeechRecognition]);

  const ensureRecognition = () => {
    if (!SpeechRecognition) {
      setSupported(false);
      setError('Speech recognition is not supported in this browser.');
      return null;
    }

    if (!recognitionRef.current) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const segment = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += `${segment} `;
          }
        }
        if (finalText.trim()) onTranscript(finalText.trim());
      };

      recognition.onstart = () => {
        setError('');
        setIsListening(true);
      };
      recognition.onerror = (event) => {
        const code = event?.error || 'unknown';
        if (code === 'not-allowed') {
          setError('Microphone permission was denied. Please allow mic access.');
        } else if (code === 'network') {
          setError(
            'Speech service network error. Check internet, disable VPN/firewall blockers, and try Chrome on localhost/HTTPS.'
          );
        } else if (code === 'no-speech') {
          setError('No speech detected. Please try speaking again.');
        } else {
          setError(`Speech recognition error: ${code}`);
        }
        setIsListening(false);
      };
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }

    return recognitionRef.current;
  };

  const start = () => {
    const recognition = ensureRecognition();
    if (!recognition) return;
    setError('');
    try {
      recognition.start();
    } catch (err) {
      const message = err?.message || '';
      if (!message.includes('already started')) {
        setError('Unable to start microphone. Please try again.');
      }
    }
  };

  const stop = () => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsListening(false);
  };

  return { supported, isListening, error, start, stop };
}
