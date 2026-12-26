'use client';
import { useState } from 'react';
import Form from './Form';
import TypewritingFields from './TypewritingFields';

/** After login: asked once (until saved) to students registered before the question was added. */
export default function TypewritingPrompt() {
  const [show, setShow] = useState(true);
  if (!show) return null;
  return (
    <div className="modal g4modal">
      <div className="card" role="dialog" aria-modal="true" style={{ maxHeight: '90vh', overflow: 'auto' }}>
        <h2 style={{ marginTop: 0 }}>⌨️ தட்டச்சு / சுருக்கெழுத்துத் தகுதி</h2>
        <Form action="/api/typewriting" submit="சேமி / Save" onDone={() => setShow(false)}>
          <TypewritingFields />
        </Form>
      </div>
    </div>
  );
}
