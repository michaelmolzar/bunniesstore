import React from 'react';
import { HelpCircle } from 'lucide-react';

const FAQ = () => {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <HelpCircle className="mx-auto h-16 w-16 text-accent mb-6" />
        <h1 className="font-hero text-4xl md:text-5xl text-primary border-b-4 border-primary pb-4 inline-block uppercase tracking-wider">
          Häufig gestellte Fragen (FAQ)
        </h1>
        <p className="mt-6 text-lg text-gray-800 font-bold uppercase tracking-wider">
          Hier findest du Antworten auf die wichtigsten Fragen rund um die Trikot-Bestellung.
        </p>
      </div>

      <div className="bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary overflow-hidden rounded-none">
        <div className="px-6 py-8 sm:p-10">
          <div className="space-y-10">
            {/* Placeholder for FAQ items */}
            <div className="border-l-4 border-accent pl-6">
              <h3 className="text-2xl font-hero text-primary uppercase tracking-wider mb-3">
                Wie lange dauert die Lieferung?
              </h3>
              <div className="text-base text-gray-800 font-medium">
                <p>Da wir als Verein Sammelbestellungen aufgeben, um bessere Konditionen zu erhalten, hängt die Lieferzeit vom Zeitpunkt der Bestellung beim Lieferanten ab. In der Regel dauert es nach Abschluss einer Sammelbestellung ca. 3-4 Wochen, bis die Artikel bei uns eintreffen und an euch verteilt werden können.</p>
              </div>
            </div>
            
            <div className="border-l-4 border-accent pl-6">
              <h3 className="text-2xl font-hero text-primary uppercase tracking-wider mb-3">
                Wann gibt es die nächste Sammelbestellung?
              </h3>
              <div className="text-base text-gray-800 font-medium">
                <p>Sammelbestellungen werden in der Regel mehrmals im Jahr durchgeführt (meistens zu Beginn der Saison, vor Weihnachten und zur Rückrunde). Die genauen Fristen und Termine werden rechtzeitig über die Ankündigungen im Dashboard sowie per E-Mail bekannt gegeben.</p>
              </div>
            </div>

            <div className="border-l-4 border-accent pl-6">
              <h3 className="text-2xl font-hero text-primary uppercase tracking-wider mb-3">
                Wie funktioniert die Bezahlung?
              </h3>
              <div className="text-base text-gray-800 font-medium">
                <p>Sobald du deine Bestellung im Dashboard aufgegeben hast, erhältst du eine Zahlungsaufforderung. Bitte beachte, dass deine Bestellung erst nach vollständigem Zahlungseingang verbindlich in die nächste Sammelbestellung aufgenommen wird.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FAQ;
