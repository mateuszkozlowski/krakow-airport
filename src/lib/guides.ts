import type { Locale } from "./weather/model";
import { guideIds, guidePath, type GuideId } from "./guide-paths";
export { guideIds, guidePath, type GuideId } from "./guide-paths";

export const reviewedAt = "2026-12-25";
export type GuideLink = { label: string; href: string };
export type GuideSection = {
  id: string;
  title: string;
  paragraphs?: string[];
  steps?: string[];
  bullets?: string[];
  table?: { caption: string; headers: string[]; rows: string[][] };
  template?: string;
  links?: GuideLink[];
};
export type Guide = {
  id: GuideId;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  answer: string;
  minutes: number;
  sections: GuideSection[];
  sources: GuideLink[];
  related: GuideId[];
  partner?: boolean;
};

const eu = {
  pl: "https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_pl.htm",
  en: "https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_en.htm",
};
const rules =
  "https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32004R0261";
const authority = "https://pasazerlotniczy.ulc.gov.pl/prawa-pasazera";
const airport = {
  pl: {
    arrivals: "https://krakowairport.pl/pl/pasazer/loty/polaczenia/przyloty",
    departures: "https://krakowairport.pl/pl/pasazer/loty/polaczenia/odloty",
  },
  en: {
    arrivals:
      "https://krakowairport.pl/en/passenger/flights/destinations/arrivals",
    departures:
      "https://krakowairport.pl/en/passenger/flights/destinations/departures",
  },
};
const pansaIls =
  "https://www.pansa.pl/nowy-ils-w-krakowie-uzyskal-dopuszczenie-do-pracy-operacyjnej/";

export const guides: Record<Locale, Record<GuideId, Guide>> = {
  pl: {
    fog: {
      id: "fog",
      slug: "mgla-balice",
      shortTitle: "Mgła w Balicach",
      title: "Mgła w Balicach. Co sprawdzić przed lotem?",
      description:
        "Jak czytać prognozę dla Balic, gdzie sprawdzić swój lot i co zrobić, gdy rano zapowiada się mgła.",
      answer:
        "Sprawdź pogodę dla godziny swojego lotu, wiadomości od linii i tablicę lotniska. Dopóki przewoźnik nie poda innych instrukcji, przyjedź na odprawę o zwykłej porze.",
      minutes: 4,
      sections: [
        {
          id: "przed-wyjazdem",
          title: "Zanim wyjedziesz na lotnisko",
          steps: [
            "Na osi pogody wybierz przylot lub odlot, a potem godzinę z biletu. Po kliknięciu zobaczysz widzialność, chmury i wiatr.",
            "Sprawdź aplikację linii, SMS-y i e-mail. Numer rezerwacji trzymaj pod ręką.",
            "Zajrzyj na oficjalną tablicę lotów. Prognoza mówi o warunkach, a przewoźnik o zmianach Twojego połączenia.",
            "Przygotuj leki, ładowarkę i rzeczy potrzebne podczas dłuższego oczekiwania. Nie wkładaj ich do bagażu rejestrowanego.",
          ],
          links: [
            { label: "Pogoda na godzinę lotu w Balicach", href: "/pl" },
            { label: "Oficjalna tablica odlotów", href: airport.pl.departures },
            { label: "Oficjalna tablica przylotów", href: airport.pl.arrivals },
          ],
        },
        {
          id: "pogoda-a-status",
          title: "Którą godzinę i który lot sprawdzić?",
          paragraphs: [
            "Oś pokazuje czas lokalny w Balicach. Dla przylotu wybierz planowane lądowanie w Krakowie, a dla odlotu godzinę wylotu. Jeśli lecisz w okolicach północy, sprawdź także datę.",
            "Na tablicy lotniska szukaj numeru rejsu z rezerwacji, nie tylko miasta. Kolor na osi opisuje pogodę. Nie oznacza odwołania lotu ani decyzji o przekierowaniu. Jeśli komunikaty są różne, poproś przewoźnika o instrukcję dotyczącą Twojej rezerwacji.",
          ],
        },
        {
          id: "rozne-loty",
          title: "Dlaczego jeden samolot ląduje, a drugi nie?",
          paragraphs: [
            "Znaczenie mają widzialność wzdłuż pasa, wysokość chmur, procedura podejścia, wyposażenie samolotu i uprawnienia załogi. Warunki mogą zmienić się między kolejnymi podejściami.",
            "Widzialność ogólna w pomiarze METAR i widzialność na pasie, czyli RVR, to różne pomiary. Gdy dostępne jest RVR, pokazujemy je osobno. Sam próg 550 metrów nie rozstrzyga, czy dany samolot wyląduje.",
          ],
          links: [
            {
              label: "Jak czytamy pomiary i prognozy",
              href: "/pl/metodologia",
            },
          ],
        },
        {
          id: "poprawa",
          title: "Kiedy mgła ustąpi?",
          paragraphs: [
            "Patrz na przebieg kolejnych godzin i możliwe pogorszenia zaznaczone na osi. Źródło danych sprawdzisz pod ikoną informacji obok wybranej godziny.",
            "Wschód słońca nie oznacza automatycznego końca mgły. Przy słabym wietrze i wilgotnym powietrzu może utrzymać się dłużej. Nawet po poprawie przewoźnicy potrzebują czasu na obsłużenie opóźnionych rejsów.",
          ],
        },
        {
          id: "ils",
          title: "Co zmieni nowy ILS?",
          paragraphs: [
            "PAŻP zapowiedziała CAT II w pierwszym kwartale 2027, po certyfikacji i spełnieniu wymagań lotniska. Dokładne warunki użytkowania zależą od bieżących procedur. Nowe urządzenie nie usuwa mgły ani wszystkich ograniczeń załóg i samolotów.",
          ],
          links: [{ label: "Komunikat PAŻP o ILS w Krakowie", href: pansaIls }],
        },
        {
          id: "gdy-zmiana",
          title: "Gdy lot jest opóźniony lub odwołany",
          paragraphs: [
            "Zapisz wiadomość z przyczyną i godziną zmiany. Przy dłuższym oczekiwaniu zapytaj linię o posiłki, a jeśli nocleg jest konieczny, o hotel i dojazd. Pogoda nie znosi automatycznie prawa do opieki.",
            "Jeśli samolot skierowano na inne lotnisko, przed samodzielnym zamówieniem przejazdu zapytaj o transport organizowany przez linię.",
          ],
          links: [
            {
              label: "Opóźnienie: progi opieki i dalsze kroki",
              href: guidePath("pl", "delay"),
            },
            {
              label: "Odwołanie: zmiana trasy albo zwrot biletu",
              href: guidePath("pl", "cancelled"),
            },
            {
              label: "Przekierowanie do Katowic: przejazd i bagaż",
              href: guidePath("pl", "diverted"),
            },
          ],
        },
      ],
      sources: [
        { label: "Kraków Airport: odloty", href: airport.pl.departures },
        { label: "Kraków Airport: przyloty", href: airport.pl.arrivals },
        {
          label: "PAŻP: ILS w Krakowie",
          href: pansaIls,
        },
        { label: "UE: prawa pasażera", href: eu.pl },
      ],
      related: ["care", "cancelled", "diverted"],
    },
    cancelled: {
      id: "cancelled",
      slug: "odwolany-lot",
      shortTitle: "Odwołany lot",
      title: "Odwołany lot z Balic. Co zrobić po kolei?",
      description:
        "Zmiana lotu czy zwrot pieniędzy, opieka podczas oczekiwania i dokumenty do reklamacji po odwołaniu rejsu.",
      answer:
        "Wybierz z linią dalszą podróż albo zwrot ceny biletu. Jeśli czekasz na najbliższe połączenie zastępcze, zapytaj o posiłki i potrzebny nocleg. Odszkodowanie sprawdź osobno.",
      minutes: 5,
      partner: true,
      sections: [
        {
          id: "pierwsze-kroki",
          title: "Sprawdź rezerwację i wiadomości od linii",
          steps: [
            "Zachowaj wiadomość o odwołaniu, numer lotu i rezerwacji. Zrób zrzut proponowanych połączeń zastępczych.",
            "Sprawdź aplikację przewoźnika. Równolegle możesz skontaktować się z obsługą na lotnisku, czatem lub infolinią.",
            "Powiedz, czy chcesz kontynuować podróż. Przed przyjęciem zwrotu sprawdź, co oznacza to dla dalszej obsługi rezerwacji.",
          ],
        },
        {
          id: "wybor",
          title: "Zmiana trasy czy zwrot?",
          paragraphs: [
            "Przy odwołaniu wybierasz jedną z opcji. Zapytaj o konkretny lot, termin i warunki, zanim potwierdzisz decyzję.",
            "Zwrot ceny biletu powinien nastąpić w ciągu 7 dni. Voucher zamiast pieniędzy wymaga Twojej zgody.",
            "Przed zatwierdzeniem zwrotu w aplikacji sprawdź dostępne opcje. Wybierając zwrot zamiast zmiany trasy, rezygnujesz z podróży zastępczej, a nie tylko potwierdzasz wiadomość o odwołaniu.",
          ],
          table: {
            caption: "Dostępne opcje po odwołaniu lotu",
            headers: ["Opcja", "Kiedy jest przydatna"],
            rows: [
              [
                "Najbliższa możliwa podróż",
                "Nadal chcesz dotrzeć do celu. Zapytaj o zmianę trasy w porównywalnych warunkach.",
              ],
              [
                "Podróż w późniejszym terminie",
                "Wolisz lecieć w innym dogodnym dniu, zależnie od dostępności miejsc.",
              ],
              [
                "Zwrot ceny biletu",
                "Nie chcesz kontynuować podróży i wybierasz zwrot ceny niewykorzystanej części biletu. Jeśli podróż straciła sens, zapytaj również o zwrot za odbyte odcinki i potrzebny lot powrotny do pierwszego miejsca wylotu.",
              ],
            ],
          },
        },
        {
          id: "oczekiwanie",
          title: "Posiłki i nocleg podczas oczekiwania",
          paragraphs: [
            "Jeśli czekasz na podróż zastępczą w najbliższym możliwym terminie, poproś o opiekę odpowiednią do oczekiwania. Może obejmować posiłki, kontakt z bliskimi oraz konieczny hotel z transportem.",
            "Jeśli linia nie zapewnia pomocy, zachowaj rachunki za konieczne, rozsądne wydatki i opisz próby kontaktu. Nie wybieraj drogiego hotelu lub nowego biletu bez sprawdzenia dostępnych rozwiązań.",
          ],
          links: [
            {
              label: "Jak uzyskać hotel, posiłki i zwrot wydatków",
              href: guidePath("pl", "care"),
            },
          ],
        },
        {
          id: "drugi-bilet",
          title: "Zanim kupisz drugi bilet",
          paragraphs: [
            "Poproś linię o najbliższą możliwą zmianę trasy w porównywalnych warunkach. Zapytaj także o inne dostępne połączenia, jeśli proponuje dopiero własny lot za kilka dni.",
            "Jeśli przewoźnik odmawia pomocy, zachowaj jego odpowiedź, godziny prób kontaktu oraz dostępne wtedy połączenia i ceny. Te dokumenty pomogą uzasadnić zakup zastępczej podróży.",
            "Jeśli linia nie zapewniła należnej zmiany trasy, możesz ubiegać się o zwrot kosztu nowego biletu. Znaczenie ma też to, czy wybrałeś zwrot ceny biletu po poznaniu dostępnych opcji, czy linia sama zwróciła pieniądze bez takiego wyboru.",
          ],
          links: [{ label: "UE: wybór po odwołaniu lotu", href: eu.pl }],
        },
        {
          id: "kolejny-lot",
          title: "Co z kolejnym lotem?",
          paragraphs: [
            "Przy lotach na jednej rezerwacji pokaż obsłudze całe połączenie i poproś o dotarcie do miejsca docelowego. Przy osobnych biletach kolejny przewoźnik może stosować zwykłe zasady zmiany rezerwacji lub niestawienia się na lot.",
            "Jeśli podróż jest częścią imprezy turystycznej, skontaktuj się również z organizatorem. Zanim kupisz coś samodzielnie, sprawdź warunki ubezpieczenia i zakres pomocy.",
          ],
        },
        {
          id: "reklamacja",
          title: "Kiedy sprawdzić odszkodowanie?",
          paragraphs: [
            "Znaczenie mają przyczyna odwołania, termin powiadomienia i zaproponowana trasa. Powiadomienie co najmniej 14 dni wcześniej zwykle wyłącza ryczałt. Przy krótszym wyprzedzeniu liczą się też godziny zaproponowanego lotu.",
            "Pogoda uniemożliwiająca lot może być nadzwyczajną okolicznością. Linia powinna wykazać jej wpływ i podjęte środki. Wniosek możesz złożyć bezpośrednio u przewoźnika, bez prowizji pośrednika.",
          ],
          links: [
            {
              label: "Kwoty i wzór bezpośredniej reklamacji",
              href: `${guidePath("pl", "rights")}#samodzielnie`,
            },
          ],
        },
      ],
      sources: [
        { label: "UE: odwołany lot", href: eu.pl },
        { label: "Rozporządzenie 261/2004, art. 5, 8 i 9", href: rules },
        { label: "ULC: prawa pasażera", href: authority },
      ],
      related: ["care", "rights", "diverted"],
    },
    delay: {
      id: "delay",
      slug: "opozniony-lot",
      shortTitle: "Opóźniony lot",
      title: "Opóźniony lot z Balic. Posiłki, zwrot i odszkodowanie",
      description:
        "Co zrobić przy opóźnieniu lotu z Balic, kiedy przysługuje opieka i dlaczego dla odszkodowania ważny jest czas dotarcia do celu.",
      answer:
        "Na odprawę przyjedź według instrukcji linii i godziny na bilecie. Przy dłuższym oczekiwaniu zapytaj o opiekę. Dla odszkodowania liczy się przede wszystkim opóźnienie dotarcia do celu.",
      minutes: 4,
      partner: true,
      sections: [
        {
          id: "odprawa",
          title: "Czy mogę przyjechać później?",
          paragraphs: [
            "Samo przesunięcie godziny startu nie przesuwa automatycznie odprawy ani zamknięcia bramki. Stosuj się do wiadomości przewoźnika. Jeśli nie podał nowych instrukcji, zachowaj pierwotny plan przyjazdu.",
            "Po kontroli bezpieczeństwa obserwuj tablice i aplikację. Prognozowana godzina może przesunąć się ponownie, także na wcześniejszą.",
          ],
          links: [
            {
              label: "Kraków Airport: bieżące odloty",
              href: airport.pl.departures,
            },
          ],
        },
        {
          id: "opieka",
          title: "Kiedy przysługują posiłki?",
          table: {
            caption: "Progi opóźnienia",
            headers: ["Rodzaj lotu", "Opóźnienie wylotu"],
            rows: [
              ["Do 1500 km", "Co najmniej 2 godziny"],
              [
                "W UE powyżej 1500 km oraz pozostałe: 1500–3500 km",
                "Co najmniej 3 godziny",
              ],
              ["Pozostałe loty", "Co najmniej 4 godziny"],
            ],
          },
          paragraphs: [
            "Posiłki i napoje powinny odpowiadać czasowi oczekiwania. Gdy wylot przesunięto na następny dzień (lub później) i potrzebujesz noclegu, zapytaj również o hotel i transport. Opieka przysługuje także podczas zakłóceń pogodowych.",
          ],
          links: [
            {
              label: "Hotel, vouchery i rachunki za posiłki",
              href: guidePath("pl", "care"),
            },
          ],
        },
        {
          id: "piec-godzin",
          title: "Gdy czekasz co najmniej 5 godzin",
          paragraphs: [
            "Możesz zrezygnować z podróży i zażądać zwrotu ceny niewykorzystanej części biletu. Jeśli podróż straciła sens, zwrot może objąć także odbyte odcinki. W razie potrzeby może też przysługiwać lot powrotny do pierwszego miejsca wylotu.",
            "Samo opóźnienie nie daje automatycznie takiego samego wyboru zmiany trasy jak odwołanie lotu. Jeśli nadal chcesz lecieć, ustal z linią dostępne opcje przed zakupem kolejnego biletu.",
          ],
        },
        {
          id: "przylot",
          title: "Dla odszkodowania ważny jest przylot",
          paragraphs: [
            "Dotarcie do końcowego miejsca podróży co najmniej 3 godziny później może dawać prawo do ryczałtu. Warto zapisać godzinę otwarcia drzwi samolotu po przylocie. Przy przesiadce na jednej rezerwacji znaczenie ma końcowy cel.",
            "Kwota zależy od trasy, a uprawnienie od przyczyny i okoliczności. Nie każde trzygodzinne opóźnienie oznacza wypłatę. W reklamacji poproś linię o konkretną przyczynę zakłócenia.",
          ],
          links: [
            {
              label: "Kwoty odszkodowania i reklamacja do linii",
              href: guidePath("pl", "rights"),
            },
          ],
        },
        {
          id: "dokumenty",
          title: "Co zachować?",
          bullets: [
            "Potwierdzenie rezerwacji i kartę pokładową.",
            "Wiadomości o zmianach i odpowiedzi obsługi.",
            "Rachunki za konieczne wydatki.",
            "Planowaną oraz rzeczywistą godzinę dotarcia do celu.",
          ],
          paragraphs: [
            "Zapisuj każdą kolejną prognozowaną godzinę osobno. Zrzut tablicy z napisem „opóźniony” nie zastąpi informacji o dotarciu do końcowego celu. Przy przesiadce zachowaj też dane następnego odcinka i propozycję zmiany rezerwacji.",
          ],
          links: [
            {
              label: "Jeśli linia odwoła lot: wybór dalszej podróży",
              href: guidePath("pl", "cancelled"),
            },
          ],
        },
      ],
      sources: [
        { label: "UE: opóźnienia lotów", href: eu.pl },
        { label: "Rozporządzenie 261/2004, art. 6 i 9", href: rules },
      ],
      related: ["care", "rights", "cancelled"],
    },
    diverted: {
      id: "diverted",
      slug: "przekierowany-lot",
      shortTitle: "Przekierowanie lotu",
      title: "Lot do Balic przekierowany do Katowic. Co dalej?",
      description:
        "Gdzie pytać o przejazd do Krakowa, co ustalić przed zamówieniem transportu i jak udokumentować dodatkowe koszty.",
      answer:
        "Po lądowaniu sprawdź instrukcje załogi i przewoźnika. Zapytaj, dokąd linia organizuje transport i skąd odjeżdża. Przed zamówieniem przejazdu na własną rękę ustal zasady zwrotu kosztów.",
      minutes: 4,
      sections: [
        {
          id: "po-ladowaniu",
          title: "Najpierw uzyskaj konkretną informację",
          steps: [
            "Sprawdź SMS, aplikację i komunikaty po wyjściu z samolotu. Zapisz informację o lotnisku oraz godzinie przylotu.",
            "Zapytaj przedstawiciela linii, czy jedziesz do Balic, centrum Krakowa czy innego uzgodnionego miejsca.",
            "Ustal punkt zbiórki, godzinę odjazdu i sposób przewozu bagażu. Jeśli podróżujesz z dzieckiem lub potrzebujesz asysty, powiedz o tym od razu.",
          ],
        },
        {
          id: "transport",
          title: "Kto odpowiada za przejazd?",
          paragraphs: [
            "Jeśli linia kieruje Cię na inne lotnisko obsługujące to samo miasto lub region, przepisy przewidują koszt przewozu do pierwotnie zarezerwowanego lotniska albo innego bliskiego miejsca uzgodnionego z pasażerem.",
            "Przy przekierowaniu z Balic do Pyrzowic zapytaj wprost o dojazd do celu w Krakowie wskazanego w rezerwacji. Jeśli linia twierdzi, że podróż skończyła się w Katowicach, poproś o pisemne uzasadnienie i plan dalszej podróży zgodny z rezerwacją. Zasada dotycząca lotnisk tego samego miasta lub regionu nie rozstrzyga automatycznie każdego przekierowania KRK–KTW.",
          ],
          links: [{ label: "UE: przekierowanie i zmiana trasy", href: eu.pl }],
        },
        {
          id: "samodzielnie",
          title: "Gdy chcesz zorganizować przejazd samodzielnie",
          paragraphs: [
            "Zanim zamówisz taksówkę, zapytaj linię, czy zapewni przejazd i w jakim czasie. Zachowaj odpowiedź lub ślad próby kontaktu. Ustal, czy akceptuje transport na własną rękę i jaki koszt uzna.",
            "Jeśli musisz zdecydować bez odpowiedzi linii, wybierz przejazd w rozsądnej cenie i zachowaj rachunek z trasą, datą oraz kwotą. Rachunek potwierdza koszt, ale nie gwarantuje jego zwrotu.",
          ],
          links: [
            {
              label: "Jak dokumentować konieczne wydatki",
              href: `${guidePath("pl", "care")}#rachunki`,
            },
          ],
        },
        {
          id: "kolejny-etap",
          title: "Co z bagażem i dalszą rezerwacją?",
          paragraphs: [
            "Zapytaj, gdzie odbierzesz bagaż i czy jedzie z Tobą. Nie opuszczaj strefy odbioru bez wyjaśnienia, co zrobić z bagażem, który nie dotarł. Jego brak zgłoś obsłudze bagażowej.",
            "Powiadom hotel, osobę odbierającą lub kolejnego przewoźnika o zmianie. Jeśli samochód czeka na parkingu w Balicach, uwzględnij to przy ustalaniu z linią miejsca docelowego przejazdu.",
          ],
        },
        {
          id: "odbior",
          title: "Odbierasz kogoś z Balic?",
          paragraphs: [
            "Sprawdź numer rejsu na tablicy przylotów i poproś pasażera o wiadomość po lądowaniu. Sama informacja o Katowicach nie wskazuje jeszcze miejsca, do którego linia dowiezie podróżnych.",
            "Przed zmianą miejsca odbioru ustal, czy pasażer korzysta z transportu linii i dokąd jedzie. Jeśli zdecydujecie się na własny przejazd, pasażer powinien wyjaśnić obsłudze, że nie pojedzie zamówionym autokarem, oraz ustalić odbiór bagażu.",
          ],
          links: [
            {
              label: "Kraków Airport: tablica przylotów",
              href: airport.pl.arrivals,
            },
          ],
        },
        {
          id: "reklamacja",
          title: "Jak opisać sytuację w reklamacji?",
          bullets: [
            "Podaj planowane i rzeczywiste lotnisko przylotu.",
            "Opisz zaoferowany transport oraz próby kontaktu z linią.",
            "Dołącz rachunki i podaj godzinę dotarcia do uzgodnionego celu.",
            "Oddziel żądanie zwrotu wydatków od pytania o odszkodowanie ryczałtowe.",
          ],
          links: [
            {
              label: "Wzór reklamacji bez pośrednika",
              href: `${guidePath("pl", "rights")}#wzor`,
            },
          ],
        },
      ],
      sources: [
        { label: "UE: prawa pasażera", href: eu.pl },
        { label: "Rozporządzenie 261/2004, art. 8 ust. 3", href: rules },
        { label: "ULC: prawa pasażera", href: authority },
      ],
      related: ["care", "rights", "fog"],
    },
    care: {
      id: "care",
      slug: "hotel-i-posilki",
      shortTitle: "Hotel i posiłki",
      title: "Hotel, posiłki i transport przy zakłóceniu lotu",
      description:
        "Kiedy zapytać linię o pomoc, co zrobić bez vouchera i jak zachować dokumenty potrzebne do zwrotu wydatków.",
      answer:
        "O pomoc poproś przewoźnika, który obsługuje lot. Przy odpowiednio długim oczekiwaniu przysługują posiłki i napoje, a przy koniecznym noclegu również hotel z transportem. Dotyczy to także złej pogody.",
      minutes: 4,
      sections: [
        {
          id: "kiedy",
          title: "Kiedy przysługuje opieka?",
          paragraphs: [
            "Przy opóźnieniu wylotu progi wynoszą 2 godziny do 1500 km, 3 godziny dla lotów w UE ponad 1500 km oraz pozostałych 1500–3500 km, a 4 godziny dla pozostałych tras. Przy odwołaniu i oczekiwaniu na najbliższą podróż zastępczą poproś o opiekę od razu.",
            "Hotel przysługuje, gdy nocleg jest konieczny w sytuacji objętej prawem do opieki. Przy opóźnieniu dotyczy to wylotu przesuniętego na następny dzień lub później. Linia powinna zapewnić również transport między lotniskiem a hotelem.",
          ],
          links: [
            {
              label: "Tabela progów przy opóźnieniu",
              href: `${guidePath("pl", "delay")}#opieka`,
            },
            {
              label: "Wybór podróży po odwołaniu",
              href: `${guidePath("pl", "cancelled")}#wybor`,
            },
          ],
        },
        {
          id: "pytania",
          title: "O co zapytać obsługę?",
          bullets: [
            "Gdzie otrzymam posiłek lub voucher i gdzie można go wykorzystać?",
            "Czy linia rezerwuje hotel, czy mam znaleźć go samodzielnie?",
            "Skąd odjeżdża transport i kiedy odbędzie się powrót na lotnisko?",
            "Jak zgłosić konieczne wydatki, jeśli pomoc nie zostanie zapewniona?",
          ],
        },
        {
          id: "bez-pomocy",
          title: "Gdy linia nie zapewnia pomocy",
          paragraphs: [
            "Zachowaj wiadomości i ślad próby kontaktu. Jeśli musisz samodzielnie zapłacić za posiłek lub nocleg, ogranicz się do niezbędnych i rozsądnych wydatków. Zachowaj szczegółowe rachunki, nie tylko potwierdzenie płatności kartą.",
            "Rozdziel na rachunkach wydatki prywatne od koniecznych kosztów. Drogi posiłek, alkohol lub hotel znacznie powyżej dostępnego standardu mogą utrudnić odzyskanie pełnej kwoty.",
          ],
        },
        {
          id: "rachunki",
          title: "Co powinno wynikać z rachunków?",
          paragraphs: [
            "Do każdego wydatku dopisz, dlaczego był potrzebny i ilu pasażerów dotyczył. Przy wspólnym rachunku rodzinnym wskaż osoby z rezerwacji. Zapisz kwotę i walutę z rachunku, a nie tylko kwotę po przeliczeniu w aplikacji banku.",
          ],
          table: {
            caption: "Dokumenty do zwrotu wydatków",
            headers: ["Wydatek", "Przydatne potwierdzenie"],
            rows: [
              [
                "Posiłek",
                "Data, zakupione produkty, kwota i liczba pasażerów.",
              ],
              [
                "Hotel",
                "Potwierdzenie pobytu z datami, rachunek i informacja, na jaki lot czekasz.",
              ],
              [
                "Przejazd do hotelu",
                "Punkt początkowy i końcowy, data, kwota oraz związek z noclegiem.",
              ],
              [
                "Brak pomocy linii",
                "Wiadomości, odpowiedzi i godziny prób uzyskania vouchera lub hotelu.",
              ],
            ],
          },
        },
        {
          id: "decyzja",
          title: "Twoja dalsza decyzja ma znaczenie",
          paragraphs: [
            "Jeśli wybierzesz zwrot ceny biletu lub lot w późniejszym dogodnym dla Ciebie terminie, dalsza opieka może już nie przysługiwać. Przed potwierdzeniem sprawdź, co obejmuje wybrana opcja.",
            "Jeśli podróżujesz z osobą wymagającą asysty, dzieckiem lub lekami wymagającymi specjalnych warunków przechowywania, zgłoś to obsłudze od razu. Nie czekaj z ważną informacją do przydzielania noclegów.",
          ],
        },
        {
          id: "zwrot",
          title: "Jak złożyć wniosek o zwrot wydatków?",
          steps: [
            "Skorzystaj z formularza reklamacji przewoźnika i wybierz kategorię dodatkowych wydatków.",
            "Podaj lot, rezerwację, czas oczekiwania i informację, jakiej pomocy nie otrzymałeś.",
            "Wypisz wydatki z kwotami i dołącz rachunki. Zachowaj kopię wysłanego formularza.",
          ],
          paragraphs: [
            "Zwrot tych kosztów zgłoś jako osobne żądanie, nawet jeśli jednocześnie pytasz o odszkodowanie. Odmowa ryczałtu z powodu pogody nie wyjaśnia jeszcze, co z kosztami należnej opieki.",
          ],
          links: [
            {
              label: "Reklamacja do przewoźnika i wzór wiadomości",
              href: `${guidePath("pl", "rights")}#samodzielnie`,
            },
            { label: "UE: zakres prawa do opieki", href: eu.pl },
          ],
        },
      ],
      sources: [
        { label: "UE: pomoc i opieka", href: eu.pl },
        { label: "Rozporządzenie 261/2004, art. 6 i 9", href: rules },
      ],
      related: ["delay", "cancelled", "rights"],
    },
    rights: {
      id: "rights",
      slug: "prawa-pasazera",
      shortTitle: "Odszkodowanie i reklamacja",
      title: "Odszkodowanie za lot. Jak sprawdzić i złożyć reklamację?",
      description:
        "Kwoty 250, 400 i 600 euro, wpływ pogody, bezpłatna reklamacja do linii i koszty zlecenia sprawy pośrednikowi.",
      answer:
        "Reklamację możesz złożyć samodzielnie u linii, bez prowizji. Odszkodowanie zależy od przyczyny zakłócenia i przebiegu podróży. Zwrot biletu oraz opieka to osobne uprawnienia.",
      minutes: 5,
      partner: true,
      sections: [
        {
          id: "kiedy",
          title: "Kiedy sprawdzić prawo do odszkodowania?",
          paragraphs: [
            "Przy opóźnieniu dotarcia do końcowego celu co najmniej 3 godziny, odwołaniu lotu albo odmowie wejścia na pokład. Dla odwołania znaczenie ma również termin powiadomienia i zaproponowana podróż zastępcza.",
            "Przepisy UE obejmują wyloty z Balic niezależnie od siedziby linii. Przy przylocie spoza UE do Balic co do zasady lot musi obsługiwać przewoźnik unijny. Przy przesiadkach sprawdź całą rezerwację, nie tylko jeden odcinek. Pełny zakres i wyjątki podaje portal UE.",
          ],
          links: [
            {
              label: "UE: kiedy obowiązują europejskie prawa pasażera",
              href: eu.pl,
            },
          ],
        },
        {
          id: "kwoty",
          title: "Ile wynosi ryczałt?",
          table: {
            caption: "Kwoty odszkodowania według trasy",
            headers: ["Trasa", "Podstawowa kwota"],
            rows: [
              ["Do 1500 km", "250 EUR"],
              ["W UE powyżej 1500 km oraz pozostałe: 1500–3500 km", "400 EUR"],
              ["Pozostałe loty ponad 3500 km", "600 EUR"],
            ],
          },
          paragraphs: [
            "W określonych sytuacjach kwota może być obniżona. Dla ostatniej grupy przy opóźnieniu przylotu od 3 do 4 godzin może wynosić 300 EUR. Kwota ryczałtu nie jest ceną biletu ani zwrotem rachunków za hotel.",
          ],
        },
        {
          id: "pogoda",
          title: "Czy mgła wyklucza wypłatę?",
          paragraphs: [
            "Warunki pogodowe uniemożliwiające wykonanie lotu mogą stanowić nadzwyczajną okoliczność. Linia powinna wykazać ich wpływ i podjęcie racjonalnych środków. Samo hasło „pogoda” ani kolor na naszej osi nie rozstrzygają sprawy.",
            "Nawet jeśli ryczałt nie przysługuje, nadal mogą przysługiwać posiłki, konieczny nocleg, zwrot biletu lub zmiana trasy na zasadach właściwych dla Twojej sytuacji.",
          ],
          links: [
            {
              label: "Posiłki i hotel także podczas złej pogody",
              href: guidePath("pl", "care"),
            },
            {
              label: "Co prognoza mgły mówi o Twoim locie",
              href: guidePath("pl", "fog"),
            },
          ],
        },
        {
          id: "samodzielnie",
          title: "Złóż reklamację bezpośrednio do linii",
          steps: [
            "Otwórz oficjalny formularz przewoźnika obsługującego lot. Nie musisz płacić pośrednikowi za samo złożenie reklamacji.",
            "Podaj numer rezerwacji, lot, datę, trasę i rzeczywistą godzinę dotarcia do celu. Opisz, czego żądasz.",
            "Dołącz potwierdzenie rezerwacji, komunikaty oraz rachunki, jeśli ubiegasz się o zwrot wydatków.",
            "Zachowaj numer sprawy i odpowiedź. Jeśli spór pozostaje nierozwiązany, sprawdź drogę postępowania u Rzecznika Praw Pasażerów lub właściwego organu.",
          ],
          paragraphs: [
            "Sprawdź w rezerwacji nazwę linii wykonującej rejs. Może różnić się od sprzedawcy biletu lub marki widocznej przy numerze połączenia. Rozdziel w formularzu odszkodowanie ryczałtowe, zwrot ceny biletu i zwrot wydatków. To trzy różne żądania i wymagają innych dokumentów.",
          ],
        },
        {
          id: "brak-porozumienia",
          title: "Gdy odpowiedź linii nie rozwiązuje sprawy",
          paragraphs: [
            "Najpierw złóż reklamację do przewoźnika i zachowaj potwierdzenie. Dla zdarzenia przy wylocie z Balic sprawdź zasady wniosku do Rzecznika Praw Pasażerów przy ULC. Przy wylocie z innego państwa właściwy może być tamtejszy organ. Narodowość pasażera ani miejsce zakupu biletu nie wystarczą do wyboru instytucji.",
            "Przygotuj pierwotną reklamację, odpowiedź linii, rezerwację oraz dokumenty dotyczące żądanej kwoty. Sprawdź właściwość organu i terminy przed wysłaniem wniosku. Postępowanie polubowne i dochodzenie roszczenia w sądzie to różne ścieżki.",
          ],
          links: [
            {
              label: "Rzecznik Praw Pasażerów: informacje ULC",
              href: authority,
            },
            {
              label: "UE: sposoby dochodzenia praw po reklamacji",
              href: eu.pl,
            },
          ],
        },
        {
          id: "wzor",
          title: "Krótki wzór wiadomości",
          paragraphs: [
            "Uzupełnij nawiasy i usuń fragmenty, które nie dotyczą Twojej sytuacji. Nie wpisuj danych płatniczych do narzędzi innych niż formularz przewoźnika.",
          ],
          template:
            "Dzień dobry,\n\nreklamacja dotyczy lotu [numer] z [data], na trasie [trasa], rezerwacja [numer]. Lot został [opóźniony / odwołany]. Do miejsca docelowego dotarłem/am o [godzina], zamiast o [godzina planowana].\n\nProszę o wskazanie konkretnej przyczyny zakłócenia i rozpatrzenie mojego żądania [odszkodowania na podstawie rozporządzenia 261/2004 / zwrotu udokumentowanych wydatków w kwocie ...].\n\nW załączeniu: [rezerwacja, komunikaty, rachunki].\nProszę o odpowiedź i numer sprawy.",
        },
      ],
      sources: [
        { label: "UE: prawa pasażerów linii lotniczych", href: eu.pl },
        { label: "Rozporządzenie 261/2004", href: rules },
        { label: "ULC: prawa pasażera", href: authority },
      ],
      related: ["care", "delay", "cancelled"],
    },
  },
  en: {
    fog: {
      id: "fog",
      slug: "fog-at-krakow-airport",
      shortTitle: "Fog at Kraków Airport",
      title: "Fog at Kraków Airport. What should you check?",
      description:
        "How to read the airport forecast, check your flight and prepare for a foggy morning at Kraków Airport.",
      answer:
        "Check the weather for your flight time, your airline messages and the airport board. Unless the airline gives different instructions, arrive for check-in at the usual time.",
      minutes: 4,
      sections: [
        {
          id: "before-you-leave",
          title: "Before leaving for the airport",
          steps: [
            "Choose arrival or departure on the weather timeline, then the time on your ticket. Select a time to see visibility, clouds and wind.",
            "Check your airline app, text messages and email. Keep your booking reference available.",
            "Check the official airport flight board. The forecast describes conditions; the airline confirms changes to your flight.",
            "Keep medication, a charger and essentials for a longer wait in your cabin bag.",
          ],
          links: [
            {
              label: "Weather for your flight time at Kraków Airport",
              href: "/en",
            },
            { label: "Official departures board", href: airport.en.departures },
            { label: "Official arrivals board", href: airport.en.arrivals },
          ],
        },
        {
          id: "weather-and-status",
          title: "Which time and flight should you check?",
          paragraphs: [
            "The timeline uses local time at Kraków Airport. For an arrival, choose your scheduled landing in Kraków; for a departure, use your scheduled take-off time. Check the date too when travelling around midnight.",
            "Search the airport board by the flight number on your booking, not only the city. A timeline colour describes weather. It does not announce a cancellation or a diversion. If messages differ, ask the airline for instructions for your booking.",
          ],
        },
        {
          id: "different-flights",
          title: "Why can one aircraft land while another cannot?",
          paragraphs: [
            "Runway visibility, cloud height, the approach procedure, aircraft equipment and crew qualifications all matter. Conditions can change between approaches.",
            "General visibility in a METAR and runway visual range, or RVR, are different measurements. We show RVR separately when it is available. A general visibility threshold of 550 metres cannot decide whether a particular aircraft will land.",
          ],
          links: [
            {
              label: "How we read observations and forecasts",
              href: "/en/methodology",
            },
          ],
        },
        {
          id: "improvement",
          title: "When will the fog clear?",
          paragraphs: [
            "Look at the coming hours and the possible deteriorations marked on the timeline. The information icon beside the selected time shows the data source.",
            "Sunrise does not automatically clear fog. Light winds and moist air can keep it in place. Airlines may also need time to work through delayed services after conditions improve.",
          ],
        },
        {
          id: "ils",
          title: "What changes with the new ILS?",
          paragraphs: [
            "PANSA announced a plan for CAT II in the first quarter of 2027, following certification and airport requirements. Availability depends on current procedures. New equipment does not remove fog or all aircraft and crew limitations.",
          ],
          links: [
            {
              label: "PANSA announcement about the Kraków ILS (Polish)",
              href: pansaIls,
            },
          ],
        },
        {
          id: "disruption",
          title: "If your flight is delayed or cancelled",
          paragraphs: [
            "Save the message explaining the change and its time. For a longer wait, ask the airline about meals and, if an overnight stay is necessary, a hotel and transport. Weather does not automatically remove care rights.",
            "If your flight lands at another airport, ask about airline-arranged transport before booking your own journey.",
          ],
          links: [
            {
              label: "Delay: care thresholds and next steps",
              href: guidePath("en", "delay"),
            },
            {
              label: "Cancellation: rerouting or ticket reimbursement",
              href: guidePath("en", "cancelled"),
            },
            {
              label: "Diversion to Katowice: transfers and baggage",
              href: guidePath("en", "diverted"),
            },
          ],
        },
      ],
      sources: [
        { label: "Kraków Airport: departures", href: airport.en.departures },
        { label: "Kraków Airport: arrivals", href: airport.en.arrivals },
        {
          label: "PANSA: Kraków ILS",
          href: pansaIls,
        },
        { label: "EU passenger rights", href: eu.en },
      ],
      related: ["care", "cancelled", "diverted"],
    },
    cancelled: {
      id: "cancelled",
      slug: "cancelled-flight",
      shortTitle: "Cancelled flight",
      title: "Flight cancelled at Kraków Airport. What next?",
      description:
        "Choosing rerouting or a refund, getting care during the wait and keeping the documents needed for a claim.",
      answer:
        "Choose onward travel or reimbursement with your airline. If you are waiting for the earliest replacement journey, ask about meals and any necessary overnight stay. Check compensation separately.",
      minutes: 5,
      partner: true,
      sections: [
        {
          id: "first-steps",
          title: "Check your booking and airline messages",
          steps: [
            "Save the cancellation message, flight number and booking reference. Capture the replacement options offered.",
            "Check the airline app. You can also contact its airport staff, chat or phone service.",
            "Tell the airline whether you still want to travel. Before accepting a refund, understand what that means for the rest of your booking.",
          ],
        },
        {
          id: "choice",
          title: "Rerouting or a refund?",
          paragraphs: [
            "For a cancellation, choose one of the available remedies. Ask for the actual route, date and conditions before confirming.",
            "Ticket reimbursement is due within 7 days. A voucher instead of money requires your agreement.",
            "Before confirming a refund in the app, check the available options. Choosing reimbursement instead of rerouting means giving up replacement travel, rather than simply acknowledging the cancellation message.",
          ],
          table: {
            caption: "Options after a flight cancellation",
            headers: ["Option", "When it helps"],
            rows: [
              [
                "Travel at the earliest opportunity",
                "You still want to reach your destination. Ask about rerouting under comparable transport conditions.",
              ],
              [
                "Travel on a later date",
                "You prefer another convenient date, subject to seat availability.",
              ],
              [
                "Ticket reimbursement",
                "You no longer want to continue and choose reimbursement of the unused part of your ticket. If the trip no longer serves its purpose, also ask about reimbursement of flight segments already used and a return to your first departure point if needed.",
              ],
            ],
          },
        },
        {
          id: "waiting",
          title: "Meals and a hotel while you wait",
          paragraphs: [
            "If you are waiting for rerouting at the earliest opportunity, request care appropriate to the wait. This can include meals, communication facilities and a necessary hotel with transfers.",
            "If help is not provided, keep receipts for necessary, reasonable expenses and a record of attempts to contact the airline. Check the available options before paying for an expensive hotel or a new ticket yourself.",
          ],
          links: [
            {
              label: "Getting a hotel, meals and expense reimbursement",
              href: guidePath("en", "care"),
            },
          ],
        },
        {
          id: "another-ticket",
          title: "Before buying another ticket",
          paragraphs: [
            "Ask for rerouting at the earliest opportunity under comparable transport conditions. Ask about other available services too if the airline only offers its own flight several days later.",
            "If the airline refuses assistance, keep its reply, the times you tried to contact it and the alternatives and prices available then. These records can help explain why you bought replacement travel.",
            "If the airline did not provide the rerouting it owed you, you can request reimbursement of a replacement ticket. It also matters whether you chose ticket reimbursement after being told your options or the airline refunded you without that choice.",
          ],
          links: [
            { label: "EU: your choices after a cancellation", href: eu.en },
          ],
        },
        {
          id: "connection",
          title: "What about a connecting flight?",
          paragraphs: [
            "For flights on one booking, show the airline the whole itinerary and ask to reach the final destination. If you have separate tickets, the next airline may apply its usual change or missed-flight conditions.",
            "If the flight is part of a package holiday, also contact the organiser. Check insurance and assistance arrangements before booking something yourself.",
          ],
        },
        {
          id: "claim",
          title: "When should you check compensation?",
          paragraphs: [
            "The cause, notice period and replacement itinerary matter. At least 14 days' notice usually rules out fixed compensation. With shorter notice, the times of the alternative flight also matter.",
            "Weather preventing the flight can be an extraordinary circumstance. The airline must demonstrate its effect and the reasonable measures taken. You can submit a claim directly to the airline without an intermediary's commission.",
          ],
          links: [
            {
              label: "Compensation amounts and a direct-claim template",
              href: `${guidePath("en", "rights")}#direct`,
            },
          ],
        },
      ],
      sources: [
        { label: "EU: cancelled flights", href: eu.en },
        {
          label: "Regulation 261/2004, Articles 5, 8 and 9",
          href: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261",
        },
        { label: "Polish Civil Aviation Authority", href: authority },
      ],
      related: ["care", "rights", "diverted"],
    },
    delay: {
      id: "delay",
      slug: "delayed-flight",
      shortTitle: "Delayed flight",
      title: "Delayed flight from Kraków. Meals, refunds and compensation",
      description:
        "What to do when a Kraków departure is delayed, when care applies and why compensation depends on the delay at your final destination.",
      answer:
        "Arrive for check-in according to your airline's instructions and the time on your ticket. Ask about care during a longer wait. For compensation, the delay at your final destination is what matters.",
      minutes: 4,
      partner: true,
      sections: [
        {
          id: "check-in",
          title: "Can you arrive at the airport later?",
          paragraphs: [
            "A later take-off time does not automatically move check-in or gate closing. Follow airline messages. Without different instructions, keep your original airport arrival plan.",
            "After security, watch the boards and app. The estimated time can change again, including becoming earlier.",
          ],
          links: [
            {
              label: "Kraków Airport: current departures",
              href: airport.en.departures,
            },
          ],
        },
        {
          id: "care",
          title: "When are you entitled to meals?",
          table: {
            caption: "Departure delay thresholds",
            headers: ["Flight", "Departure delay"],
            rows: [
              ["Up to 1500 km", "At least 2 hours"],
              [
                "Within the EU over 1500 km; other flights: 1500–3500 km",
                "At least 3 hours",
              ],
              ["Other flights", "At least 4 hours"],
            ],
          },
          paragraphs: [
            "Meals and refreshments should be reasonable for the wait. If departure is moved to the next day or later and you need an overnight stay, also ask about a hotel and transfers. Care rights apply during weather disruption too.",
          ],
          links: [
            {
              label: "Hotels, vouchers and meal receipts",
              href: guidePath("en", "care"),
            },
          ],
        },
        {
          id: "five-hours",
          title: "After at least 5 hours",
          paragraphs: [
            "You may abandon the journey and request reimbursement of the unused part of your ticket. If the trip no longer serves its purpose, reimbursement can also cover flight segments already used. A return to the first departure point may also apply if needed.",
            "A delay alone does not automatically give the same rerouting choice as a cancellation. If you still want to travel, agree the available options with the airline before purchasing another ticket.",
          ],
        },
        {
          id: "arrival",
          title: "Compensation depends on arrival delay",
          paragraphs: [
            "Reaching your final destination at least 3 hours late can qualify for fixed compensation. Record when an aircraft door opens on arrival. For a connecting itinerary on one booking, look at the final destination.",
            "The amount depends on the route; eligibility depends on the cause and circumstances. Not every three-hour delay qualifies. Ask the airline to give a specific reason in its response.",
          ],
          links: [
            {
              label: "Compensation amounts and a direct airline claim",
              href: guidePath("en", "rights"),
            },
          ],
        },
        {
          id: "documents",
          title: "What should you keep?",
          bullets: [
            "Your booking confirmation and boarding pass.",
            "Change notifications and staff responses.",
            "Receipts for necessary expenses.",
            "Scheduled and actual arrival times at your destination.",
          ],
          paragraphs: [
            "Record each revised estimate separately. A board showing ‘delayed’ does not establish when you reached your final destination. For a connection, keep the next flight's details and any proposed booking changes too.",
          ],
          links: [
            {
              label: "If the airline cancels: choosing onward travel",
              href: guidePath("en", "cancelled"),
            },
          ],
        },
      ],
      sources: [
        { label: "EU: delayed flights", href: eu.en },
        {
          label: "Regulation 261/2004, Articles 6 and 9",
          href: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261",
        },
      ],
      related: ["care", "rights", "cancelled"],
    },
    diverted: {
      id: "diverted",
      slug: "diverted-flight",
      shortTitle: "Diverted flight",
      title: "Kraków flight diverted to Katowice. What next?",
      description:
        "Who to ask about onward travel to Kraków, what to agree before booking transport and which documents to keep.",
      answer:
        "After landing, check crew and airline instructions. Ask where the airline's transport goes and where it leaves from. Before booking your own journey, establish the expense reimbursement arrangements.",
      minutes: 4,
      sections: [
        {
          id: "after-landing",
          title: "Get specific instructions first",
          steps: [
            "Check texts, the airline app and announcements. Record the arrival airport and time.",
            "Ask whether transport is going to Kraków Airport, central Kraków or another agreed destination.",
            "Confirm the meeting point, departure time and baggage arrangements. Tell staff promptly if you have a child or require assistance.",
          ],
        },
        {
          id: "transport",
          title: "Who arranges the transfer?",
          paragraphs: [
            "If the airline sends you to another airport serving the same city or region, the rules provide for the cost of transport to the airport originally booked or another nearby destination agreed with you.",
            "For a diversion from Kraków to Katowice, ask specifically about travel to your booked destination in Kraków. If the airline says the journey has ended in Katowice, request its reasoning in writing and ask how it will complete your booking. The rule for airports serving the same city or region does not automatically settle every KRK–KTW diversion.",
          ],
          links: [{ label: "EU: diversions and rerouting", href: eu.en }],
        },
        {
          id: "your-own",
          title: "If you want to arrange transport yourself",
          paragraphs: [
            "Before booking a taxi, ask whether the airline will provide transport and when. Keep the reply or a record of contact attempts. Ask whether it agrees to you travelling independently and what cost it accepts.",
            "If you must decide without a reply, choose a reasonable option and keep a receipt showing the route, date and amount. A receipt alone does not guarantee repayment of any expense.",
          ],
          links: [
            {
              label: "How to document necessary expenses",
              href: `${guidePath("en", "care")}#receipts`,
            },
          ],
        },
        {
          id: "baggage",
          title: "Baggage and the rest of your journey",
          paragraphs: [
            "Confirm where you collect your bags and whether they travel with you. If a bag has not arrived, speak to baggage services before leaving the reclaim area.",
            "Notify your hotel, the person meeting you or your next transport operator. If your car is parked at Kraków Airport, mention that when agreeing the transfer destination.",
          ],
        },
        {
          id: "meeting-someone",
          title: "Meeting someone at Kraków Airport?",
          paragraphs: [
            "Check the flight number on the arrivals board and ask the passenger to contact you after landing. A diversion to Katowice does not tell you where the airline will take passengers afterwards.",
            "Before changing your meeting point, confirm whether the passenger is taking the airline's transfer and where it ends. If you agree to collect them independently, they should tell staff they will not use the arranged coach and clarify their baggage collection.",
          ],
          links: [
            {
              label: "Kraków Airport: arrivals board",
              href: airport.en.arrivals,
            },
          ],
        },
        {
          id: "claim",
          title: "What to put in a complaint",
          bullets: [
            "The booked and actual arrival airports.",
            "The transport offered and your attempts to contact the airline.",
            "Attach receipts and state the time you reached the agreed destination.",
            "Separate expense reimbursement from any fixed-compensation request.",
          ],
          links: [
            {
              label: "A claim template for contacting the airline directly",
              href: `${guidePath("en", "rights")}#template`,
            },
          ],
        },
      ],
      sources: [
        { label: "EU passenger rights", href: eu.en },
        {
          label: "Regulation 261/2004, Article 8(3)",
          href: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261",
        },
      ],
      related: ["care", "rights", "fog"],
    },
    care: {
      id: "care",
      slug: "hotel-and-meals",
      shortTitle: "Hotels and meals",
      title: "Hotels, meals and transfers during flight disruption",
      description:
        "When to request airline assistance, what to do without a voucher and which receipts to keep for expenses.",
      answer:
        "Ask the operating airline for help. During qualifying waits you are entitled to meals and refreshments; a necessary overnight stay can also include a hotel and transfers. Weather disruption does not automatically remove these rights.",
      minutes: 4,
      sections: [
        {
          id: "when",
          title: "When does care apply?",
          paragraphs: [
            "For departure delays, the thresholds are 2 hours up to 1500 km, 3 hours for intra-EU flights over 1500 km and other flights of 1500–3500 km, and 4 hours for other routes. After a cancellation, ask about care while waiting for rerouting at the earliest opportunity.",
            "A hotel is provided when an overnight stay is necessary in a situation covered by care rights. For a delay, this means departure is moved to the next day or later. The airline should also provide transport between the airport and the hotel.",
          ],
          links: [
            {
              label: "Care thresholds for a delay",
              href: `${guidePath("en", "delay")}#care`,
            },
            {
              label: "Your travel choices after a cancellation",
              href: `${guidePath("en", "cancelled")}#choice`,
            },
          ],
        },
        {
          id: "questions",
          title: "What should you ask staff?",
          bullets: [
            "Where can I get a meal or voucher, and where is it accepted?",
            "Will the airline book a hotel, or should I find one?",
            "Where does the transfer leave, and when will it return to the airport?",
            "How do I claim necessary expenses if assistance is not provided?",
          ],
        },
        {
          id: "without-help",
          title: "If the airline provides no assistance",
          paragraphs: [
            "Keep messages and a record of contact attempts. If you must pay for a meal or accommodation yourself, keep the costs necessary and reasonable for the wait. Save itemised receipts, not only card-payment confirmations.",
            "Separate personal purchases from necessary expenses. Expensive meals, alcohol or accommodation far above the available standard may make full reimbursement harder.",
          ],
        },
        {
          id: "receipts",
          title: "What should the receipts show?",
          paragraphs: [
            "For each expense, note why it was necessary and how many passengers it covered. Identify the passengers on your booking when using a shared family receipt. Record the amount and currency on the receipt, not only the converted amount in your banking app.",
          ],
          table: {
            caption: "Evidence for expense reimbursement",
            headers: ["Expense", "Useful evidence"],
            rows: [
              [
                "Meal",
                "Date, items purchased, amount and number of passengers.",
              ],
              [
                "Hotel",
                "Stay dates, the invoice and the flight you were waiting for.",
              ],
              [
                "Hotel transfer",
                "Start and end points, date, amount and connection with the overnight stay.",
              ],
              [
                "No airline assistance",
                "Messages, replies and the times you tried to obtain vouchers or a hotel.",
              ],
            ],
          },
        },
        {
          id: "your-choice",
          title: "Your onward choice matters",
          paragraphs: [
            "If you choose ticket reimbursement or a later flight at your convenience, care during the rest of your stay may end. Check what the option includes before confirming.",
            "Tell staff promptly about assistance needs, children or medication requiring special storage conditions. Raise important needs before hotel rooms are assigned.",
          ],
        },
        {
          id: "expenses",
          title: "How to request expense reimbursement",
          steps: [
            "Use the operating airline's complaint form and select additional expenses.",
            "Give the flight, booking, waiting time and the assistance you did not receive.",
            "List each expense and attach its receipt. Keep a copy of the submitted form.",
          ],
          paragraphs: [
            "Request these costs separately even if you are also claiming fixed compensation. A weather-based refusal of compensation does not by itself resolve the costs of care the airline should have provided.",
          ],
          links: [
            {
              label: "Direct airline complaints and a message template",
              href: `${guidePath("en", "rights")}#direct`,
            },
            { label: "EU: what care includes", href: eu.en },
          ],
        },
      ],
      sources: [
        { label: "EU: care and assistance", href: eu.en },
        {
          label: "Regulation 261/2004, Articles 6 and 9",
          href: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261",
        },
      ],
      related: ["delay", "cancelled", "rights"],
    },
    rights: {
      id: "rights",
      slug: "passenger-rights",
      shortTitle: "Compensation and claims",
      title: "Flight compensation. How to check and submit a claim",
      description:
        "The EUR 250, 400 and 600 amounts, weather exceptions, direct airline claims and the cost of using a claims service.",
      answer:
        "You can complain directly to the airline without paying an intermediary's commission. Compensation depends on the cause and the journey. Ticket reimbursement and care are separate rights.",
      minutes: 5,
      partner: true,
      sections: [
        {
          id: "eligibility",
          title: "When should you check eligibility?",
          paragraphs: [
            "After reaching your final destination at least 3 hours late, a flight cancellation or denied boarding. For a cancellation, the notice period and the replacement journey also matter.",
            "EU rules cover departures from Kraków regardless of where the airline is based. For an arrival in Kraków from outside the EU, the operating airline generally needs to be an EU carrier. Check the complete booking for connecting journeys. The EU portal explains the full scope and exceptions.",
          ],
          links: [
            { label: "EU: when European passenger rights apply", href: eu.en },
          ],
        },
        {
          id: "amounts",
          title: "How much is fixed compensation?",
          table: {
            caption: "Compensation amounts by route",
            headers: ["Route", "Basic amount"],
            rows: [
              ["Up to 1500 km", "EUR 250"],
              [
                "Within the EU over 1500 km; other flights: 1500–3500 km",
                "EUR 400",
              ],
              ["Other flights over 3500 km", "EUR 600"],
            ],
          },
          paragraphs: [
            "The amount can be reduced in specified circumstances. In the last group, an arrival delay of 3–4 hours can mean EUR 300. Fixed compensation is separate from the ticket price and reimbursement of hotel receipts.",
          ],
        },
        {
          id: "weather",
          title: "Does fog rule out compensation?",
          paragraphs: [
            "Weather preventing the flight can be an extraordinary circumstance. The airline must demonstrate its effect and the reasonable measures taken. A generic weather explanation or a colour on our timeline does not decide the claim.",
            "Even when fixed compensation does not apply, meals, a necessary hotel, reimbursement or rerouting may remain available under the rules for your situation.",
          ],
          links: [
            {
              label: "Meals and hotels during weather disruption",
              href: guidePath("en", "care"),
            },
            {
              label: "What a fog forecast tells you about your flight",
              href: guidePath("en", "fog"),
            },
          ],
        },
        {
          id: "direct",
          title: "Complain directly to the airline",
          steps: [
            "Use the operating airline's official claim form. You do not need to pay a claims service to submit the complaint.",
            "Give the booking reference, flight, date, route and actual arrival time. Explain what you are requesting.",
            "Attach the booking, airline messages and receipts if claiming expenses.",
            "Keep the case number and reply. If unresolved, check the relevant dispute-resolution body or enforcement authority.",
          ],
          paragraphs: [
            "Check the operating airline's name in your booking. It can differ from the ticket seller or the brand shown beside a flight number. Separate fixed compensation, ticket reimbursement and expense reimbursement in the form. They are different requests needing different supporting documents.",
          ],
        },
        {
          id: "unresolved",
          title: "If the airline's reply does not resolve the claim",
          paragraphs: [
            "Complain to the airline first and keep proof. For an incident on departure from Kraków, check the Polish Passenger Rights Ombudsman's application rules. For a departure from another country, that country's body may be responsible. Your nationality or where you bought the ticket is not enough to choose the right institution.",
            "Prepare your original complaint, the airline's response, booking and evidence of the amount claimed. Check the body's remit and time limits before applying. Alternative dispute resolution and pursuing a court claim are separate routes.",
          ],
          links: [
            {
              label:
                "Polish Passenger Rights Ombudsman: ULC information (Polish)",
              href: authority,
            },
            {
              label: "EU: enforcing your rights after a complaint",
              href: eu.en,
            },
          ],
        },
        {
          id: "template",
          title: "A short message template",
          paragraphs: [
            "Fill in the brackets and remove anything that does not apply. Enter payment details only in the airline's own form when required.",
          ],
          template:
            "Hello,\n\nMy complaint concerns flight [number] on [date], from [origin] to [destination], booking [reference]. The flight was [delayed / cancelled]. I reached my final destination at [actual time], instead of [scheduled time].\n\nPlease explain the specific cause of the disruption and consider my request for [compensation under Regulation 261/2004 / reimbursement of documented expenses totalling ...].\n\nAttached: [booking, airline messages, receipts].\nPlease provide a response and a case reference.",
        },
      ],
      sources: [
        { label: "EU air passenger rights", href: eu.en },
        {
          label: "Regulation 261/2004",
          href: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32004R0261",
        },
        { label: "Polish Civil Aviation Authority", href: authority },
      ],
      related: ["care", "delay", "cancelled"],
    },
  },
};

export function guideBySlug(locale: Locale, slug: string) {
  return guideIds
    .map((id) => guides[locale][id])
    .find((guide) => guide.slug === slug);
}
