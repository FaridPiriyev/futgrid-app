/**
 * Legendary teams of Ultimate 11, as on the site (lib/games/legendSquads.js): "ROLE RATING Name[/Alias][@NAT]".
 */
export type LegendSquad = { id: string; club?: number; nation?: string; season: string; year: number; players: string[] };

export const LEGEND_SQUADS: LegendSquad[] = [
  {
    id: "milan-2005", club: 114, season: "2004–05", year: 2005,
    players: [
      "GK 88 Dida/Nelson Dida@BR",
      "RB 89 Cafu", "CB 93 Paolo Maldini", "CB 92 Alessandro Nesta", "CB 87 Jaap Stam", "LB 83 Kakha Kaladze@GE", "CB 79 Alessandro Costacurta@IT",
      "MF 90 Andrea Pirlo", "MF 86 Gennaro Gattuso", "MF 87 Clarence Seedorf", "MF 91 Kaká", "MF 84 Rui Costa", "LM 79 Serginho@BR",
      "ST 93 Andriy Shevchenko", "ST 86 Hernán Crespo", "ST 85 Filippo Inzaghi", "ST 79 Jon Dahl Tomasson@DK",
    ],
  },
  {
    id: "milan-1990", club: 114, season: "1988–90", year: 1990,
    players: [
      "GK 81 Giovanni Galli@IT",
      "RB 84 Mauro Tassotti@IT", "CB 93 Franco Baresi", "CB 85 Alessandro Costacurta@IT", "LB 87 Paolo Maldini",
      "MF 91 Frank Rijkaard", "MF 82 Carlo Ancelotti@IT", "MF 85 Roberto Donadoni@IT", "MF 79 Alberigo Evani@IT",
      "ST 92 Ruud Gullit", "ST 94 Marco van Basten", "ST 78 Daniele Massaro@IT",
    ],
  },
  {
    id: "brazil-2002", nation: "BR", season: "2002", year: 2002,
    players: [
      "GK 85 Marcos", "GK 82 Dida/Nelson Dida@BR",
      "RB 89 Cafu", "CB 88 Lúcio", "CB 81 Edmílson@BR", "CB 81 Roque Júnior", "LB 90 Roberto Carlos", "RB 76 Juliano Belletti/Belletti@BR",
      "MF 83 Gilberto Silva", "MF 79 Kléberson", "MF 78 Juninho Paulista", "MF 90 Ronaldinho", "MF 77 Kaká",
      "ST 92 Rivaldo", "ST 94 Ronaldo Nazário/Ronaldo", "LW 80 Denílson", "ST 77 Edílson", "ST 76 Luizão",
    ],
  },
  {
    id: "barcelona-2009", club: 107, season: "2008–11", year: 2009,
    players: [
      "GK 85 Víctor Valdés",
      "RB 87 Dani Alves/Daniel Alves", "CB 86 Gerard Piqué", "CB 89 Carles Puyol", "LB 84 Éric Abidal", "CB 81 Rafael Márquez/Rafa Márquez", "CB 84 Javier Mascherano",
      "MF 87 Sergio Busquets", "MF 93 Xavi/Xavi Hernández", "MF 91 Andrés Iniesta", "MF 85 Yaya Touré", "MF 80 Seydou Keita",
      "RW 94 Lionel Messi", "ST 89 Samuel Eto'o", "LW 87 David Villa", "LW 85 Thierry Henry", "RW 82 Pedro", "ST 79 Bojan Krkić/Bojan",
    ],
  },
  {
    id: "barcelona-2006", club: 107, season: "2005–06", year: 2006,
    players: [
      "GK 82 Víctor Valdés",
      "RB 78 Juliano Belletti/Belletti@BR", "CB 87 Carles Puyol", "CB 84 Rafael Márquez/Rafa Márquez", "LB 80 Giovanni van Bronckhorst@NL", "RB 75 Oleguer@ES",
      "MF 78 Edmílson@BR", "MF 89 Deco", "MF 86 Xavi/Xavi Hernández", "MF 82 Andrés Iniesta", "MF 80 Mark van Bommel",
      "LW 95 Ronaldinho", "ST 89 Samuel Eto'o", "RW 80 Ludovic Giuly", "ST 81 Henrik Larsson", "RW 78 Lionel Messi",
    ],
  },
  {
    id: "barcelona-2015", club: 107, season: "2014–15", year: 2015,
    players: [
      "GK 85 Marc-André ter Stegen", "GK 83 Claudio Bravo",
      "RB 85 Dani Alves/Daniel Alves", "CB 86 Gerard Piqué", "CB 85 Javier Mascherano", "LB 82 Jordi Alba", "CB 78 Jérémy Mathieu",
      "MF 86 Sergio Busquets", "MF 84 Ivan Rakitić", "MF 88 Andrés Iniesta", "MF 84 Xavi/Xavi Hernández",
      "RW 94 Lionel Messi", "ST 90 Luis Suárez", "LW 88 Neymar", "RW 80 Pedro",
    ],
  },
  {
    id: "real-2003", club: 101, season: "2001–03", year: 2003,
    players: [
      "GK 85 Iker Casillas",
      "RB 82 Míchel Salgado@ES", "CB 86 Fernando Hierro", "CB 83 Iván Helguera@ES", "LB 90 Roberto Carlos",
      "MF 86 Claude Makélélé", "MF 94 Zinedine Zidane", "RM 91 Luís Figo", "MF 82 Guti@ES", "LM 80 Santiago Solari@AR", "LM 81 Steve McManaman@GB-ENG", "MF 79 Esteban Cambiasso",
      "ST 90 Raúl", "ST 93 Ronaldo Nazário/Ronaldo", "ST 83 Fernando Morientes",
    ],
  },
  {
    id: "real-2017", club: 101, season: "2016–17", year: 2017,
    players: [
      "GK 85 Keylor Navas",
      "RB 82 Dani Carvajal/Daniel Carvajal", "CB 89 Sergio Ramos", "CB 85 Raphaël Varane", "CB 85 Pepe", "LB 86 Marcelo", "CB 77 Nacho/Nacho Fernández",
      "MF 86 Casemiro", "MF 89 Luka Modrić", "MF 88 Toni Kroos", "MF 84 Isco", "MF 82 James Rodríguez", "MF 79 Marco Asensio",
      "LW 94 Cristiano Ronaldo", "RW 87 Gareth Bale", "ST 85 Karim Benzema", "ST 81 Álvaro Morata", "RW 77 Lucas Vázquez",
    ],
  },
  {
    id: "real-2024", club: 101, season: "2023–24", year: 2024,
    players: [
      "GK 89 Thibaut Courtois", "GK 79 Andriy Lunin",
      "RB 85 Dani Carvajal/Daniel Carvajal", "CB 87 Antonio Rüdiger", "CB 84 Éder Militão", "CB 79 Nacho/Nacho Fernández", "LB 81 Ferland Mendy",
      "MF 84 Aurélien Tchouaméni", "MF 88 Federico Valverde", "MF 88 Toni Kroos", "MF 86 Luka Modrić", "MF 83 Eduardo Camavinga", "MF 90 Jude Bellingham",
      "LW 91 Vinícius Júnior/Vinicius Junior", "RW 85 Rodrygo", "ST 77 Joselu@ES",
    ],
  },
  {
    id: "manutd-1999", club: 123, season: "1998–99", year: 1999,
    players: [
      "GK 90 Peter Schmeichel",
      "RB 84 Gary Neville", "CB 87 Jaap Stam", "CB 80 Ronny Johnsen@NO", "LB 83 Denis Irwin@IE", "CB 76 Henning Berg@NO",
      "RM 88 David Beckham", "MF 89 Roy Keane", "MF 87 Paul Scholes", "LM 87 Ryan Giggs", "MF 79 Nicky Butt@GB-ENG", "LM 77 Jesper Blomqvist@SE",
      "ST 87 Dwight Yorke@TT", "ST 85 Andy Cole@GB-ENG", "ST 83 Teddy Sheringham@GB-ENG", "ST 82 Ole Gunnar Solskjær",
    ],
  },
  {
    id: "manutd-2008", club: 123, season: "2007–08", year: 2008,
    players: [
      "GK 88 Edwin van der Sar",
      "RB 77 Wes Brown@GB-ENG", "CB 89 Rio Ferdinand", "CB 88 Nemanja Vidić", "LB 85 Patrice Evra", "RB 76 John O'Shea@IE",
      "MF 80 Owen Hargreaves@GB-ENG", "MF 83 Michael Carrick", "MF 86 Paul Scholes", "LM 84 Ryan Giggs", "MF 77 Anderson", "LM 79 Park Ji-sung/Ji-sung Park", "RM 78 Nani",
      "RW 93 Cristiano Ronaldo", "ST 88 Wayne Rooney", "ST 86 Carlos Tevez",
    ],
  },
  {
    id: "arsenal-2004", club: 104, season: "2003–04", year: 2004,
    players: [
      "GK 84 Jens Lehmann@DE",
      "RB 80 Lauren@CM", "CB 87 Sol Campbell", "CB 82 Kolo Touré", "LB 84 Ashley Cole", "LB 74 Gaël Clichy",
      "RM 82 Freddie Ljungberg/Fredrik Ljungberg", "MF 90 Patrick Vieira", "MF 82 Gilberto Silva", "LM 88 Robert Pires", "MF 78 Edu@BR", "RM 77 Ray Parlour@GB-ENG",
      "ST 94 Thierry Henry", "ST 88 Dennis Bergkamp", "LW 78 José Antonio Reyes", "RW 79 Sylvain Wiltord@FR", "ST 75 Nwankwo Kanu/Kanu",
    ],
  },
  {
    id: "chelsea-2005", club: 120, season: "2004–06", year: 2005,
    players: [
      "GK 89 Petr Čech",
      "RB 80 Paulo Ferreira", "CB 88 John Terry", "CB 87 Ricardo Carvalho", "LB 83 William Gallas", "RB 75 Glen Johnson",
      "MF 87 Claude Makélélé", "MF 89 Frank Lampard", "MF 85 Michael Essien", "RM 82 Joe Cole", "LM 82 Damien Duff", "MF 76 Tiago@PT",
      "LW 87 Arjen Robben", "ST 86 Didier Drogba", "ST 82 Eiður Guðjohnsen/Eidur Gudjohnsen", "ST 84 Hernán Crespo",
    ],
  },
  {
    id: "chelsea-2012", club: 120, season: "2011–12", year: 2012,
    players: [
      "GK 87 Petr Čech",
      "RB 82 Branislav Ivanović", "CB 80 Gary Cahill", "CB 84 John Terry", "LB 84 Ashley Cole", "CB 81 David Luiz",
      "MF 79 John Obi Mikel/Mikel John Obi", "MF 86 Frank Lampard", "MF 79 Ramires", "RM 84 Juan Mata", "LM 78 Florent Malouda",
      "ST 85 Didier Drogba", "ST 81 Fernando Torres", "RW 76 Daniel Sturridge", "LW 75 Salomon Kalou",
    ],
  },
  {
    id: "liverpool-2005", club: 108, season: "2004–05", year: 2005,
    players: [
      "GK 80 Jerzy Dudek@PL",
      "RB 77 Steve Finnan@IE", "CB 85 Jamie Carragher", "CB 84 Sami Hyypiä@FI", "LB 72 Djimi Traoré@ML", "LB 78 John Arne Riise",
      "MF 89 Steven Gerrard", "MF 85 Xabi Alonso", "MF 80 Dietmar Hamann@DE", "RM 80 Luis García@ES", "LM 76 Harry Kewell@AU", "RM 75 Vladimír Šmicer@CZ",
      "ST 78 Milan Baroš", "ST 78 Djibril Cissé", "ST 76 Fernando Morientes",
    ],
  },
  {
    id: "liverpool-2020", club: 108, season: "2019–20", year: 2020,
    players: [
      "GK 89 Alisson/Alisson Becker",
      "RB 87 Trent Alexander-Arnold", "CB 91 Virgil van Dijk", "CB 82 Joël Matip", "CB 80 Joe Gomez", "LB 87 Andrew Robertson",
      "MF 86 Fabinho", "MF 85 Jordan Henderson", "MF 83 Georginio Wijnaldum", "MF 79 James Milner", "MF 78 Alex Oxlade-Chamberlain", "MF 79 Naby Keïta",
      "RW 90 Mohamed Salah", "ST 87 Roberto Firmino", "LW 90 Sadio Mané", "ST 76 Divock Origi",
    ],
  },
  {
    id: "mancity-2023", club: 102, season: "2022–23", year: 2023,
    players: [
      "GK 88 Ederson",
      "RB 84 Kyle Walker", "CB 88 Rúben Dias", "CB 85 John Stones", "LB 82 Nathan Aké", "CB 82 Manuel Akanji",
      "MF 90 Rodri", "MF 91 Kevin De Bruyne", "MF 86 İlkay Gündoğan", "RM 87 Bernardo Silva", "LM 84 Jack Grealish", "LM 85 Phil Foden",
      "ST 91 Erling Haaland", "ST 81 Julián Álvarez", "RW 84 Riyad Mahrez",
    ],
  },
  {
    id: "bayern-2013", club: 103, season: "2012–13", year: 2013,
    players: [
      "GK 90 Manuel Neuer",
      "RB 88 Philipp Lahm", "CB 83 Jérôme Boateng", "CB 82 Dante", "LB 82 David Alaba", "CB 78 Daniel Van Buyten",
      "MF 84 Javi Martínez", "MF 88 Bastian Schweinsteiger", "MF 85 Toni Kroos", "MF 80 Luiz Gustavo", "RM 77 Xherdan Shaqiri",
      "RW 89 Arjen Robben", "LW 90 Franck Ribéry", "ST 85 Thomas Müller", "ST 84 Mario Mandžukić", "ST 82 Mario Gómez",
    ],
  },
  {
    id: "bayern-2020", club: 103, season: "2019–20", year: 2020,
    players: [
      "GK 89 Manuel Neuer",
      "RB 87 Joshua Kimmich", "RB 80 Benjamin Pavard", "CB 81 Jérôme Boateng", "CB 84 David Alaba", "LB 82 Alphonso Davies",
      "MF 86 Thiago/Thiago Alcântara", "MF 84 Leon Goretzka", "MF 82 Philippe Coutinho",
      "ST 87 Thomas Müller", "RW 85 Serge Gnabry", "LW 82 Kingsley Coman", "LW 81 Ivan Perišić", "ST 92 Robert Lewandowski",
    ],
  },
  {
    id: "inter-2010", club: 105, season: "2009–10", year: 2010,
    players: [
      "GK 87 Júlio César",
      "RB 88 Maicon", "CB 86 Lúcio", "CB 85 Walter Samuel", "LB 86 Javier Zanetti", "LB 79 Cristian Chivu", "CB 77 Marco Materazzi@IT",
      "MF 85 Esteban Cambiasso", "MF 89 Wesley Sneijder", "MF 82 Dejan Stanković", "MF 80 Thiago Motta", "MF 77 Sulley Muntari",
      "RW 88 Samuel Eto'o", "ST 87 Diego Milito", "LW 79 Goran Pandev", "ST 78 Mario Balotelli",
    ],
  },
  {
    id: "juventus-2003", club: 112, season: "2002–03", year: 2003,
    players: [
      "GK 90 Gianluigi Buffon",
      "RB 88 Lilian Thuram", "CB 82 Ciro Ferrara@IT", "CB 81 Paolo Montero@UY", "LB 85 Gianluca Zambrotta@IT", "CB 78 Mark Iuliano@IT",
      "MF 87 Edgar Davids", "MF 80 Alessio Tacchinardi@IT", "LM 91 Pavel Nedvěd", "RM 80 Mauro Camoranesi@IT",
      "ST 89 Alessandro Del Piero", "ST 87 David Trezeguet@FR", "ST 79 Marco Di Vaio@IT", "ST 75 Marcelo Zalayeta@UY",
    ],
  },
  {
    id: "porto-2004", club: 117, season: "2003–04", year: 2004,
    players: [
      "GK 82 Vítor Baía@PT",
      "RB 80 Paulo Ferreira", "CB 79 Jorge Costa@PT", "CB 84 Ricardo Carvalho", "LB 77 Nuno Valente@PT",
      "MF 80 Costinha@PT", "MF 82 Maniche@PT", "MF 87 Deco", "MF 76 Pedro Mendes@PT", "LM 76 Dmitri Alenichev@RU",
      "ST 80 Benni McCarthy@ZA", "ST 77 Derlei@BR", "ST 74 Hélder Postiga",
    ],
  },
  {
    id: "ajax-1995", club: 130, season: "1994–95", year: 1995,
    players: [
      "GK 84 Edwin van der Sar",
      "RB 79 Michael Reiziger@NL", "CB 85 Frank de Boer@NL", "CB 82 Danny Blind@NL", "LB 78 Winston Bogarde@NL",
      "MF 88 Frank Rijkaard", "MF 84 Edgar Davids", "MF 83 Clarence Seedorf", "MF 82 Ronald de Boer@NL", "MF 87 Jari Litmanen",
      "LW 85 Marc Overmars", "ST 82 Patrick Kluivert", "RW 80 Finidi George@NG", "ST 77 Nwankwo Kanu/Kanu",
    ],
  },
  {
    id: "dortmund-2013", club: 111, season: "2012–13", year: 2013,
    players: [
      "GK 82 Roman Weidenfeller@DE",
      "RB 82 Łukasz Piszczek", "CB 80 Neven Subotić", "CB 86 Mats Hummels", "LB 78 Marcel Schmelzer",
      "MF 80 Sven Bender", "MF 84 İlkay Gündoğan", "RM 82 Jakub Błaszczykowski", "MF 86 Mario Götze", "LM 85 Marco Reus", "LM 77 Kevin Großkreutz", "MF 76 Nuri Şahin",
      "ST 88 Robert Lewandowski",
    ],
  },
  {
    id: "atletico-2014", club: 110, season: "2013–14", year: 2014,
    players: [
      "GK 84 Thibaut Courtois",
      "RB 80 Juanfran/Juanfran Torres", "CB 82 Miranda", "CB 85 Diego Godín", "LB 82 Filipe Luís",
      "MF 81 Gabi", "MF 78 Tiago@PT", "MF 83 Koke", "LM 83 Arda Turan", "RM 78 Raúl García",
      "ST 85 Diego Costa", "ST 82 David Villa", "ST 73 Adrián López",
    ],
  },
  {
    id: "leicester-2016", club: 304, season: "2015–16", year: 2016,
    players: [
      "GK 80 Kasper Schmeichel",
      "RB 74 Danny Simpson@GB-ENG", "CB 75 Wes Morgan@JM", "CB 76 Robert Huth@DE", "LB 75 Christian Fuchs@AT",
      "MF 85 N'Golo Kanté", "MF 76 Danny Drinkwater", "RM 84 Riyad Mahrez", "LM 74 Marc Albrighton", "MF 72 Andy King@GB-WLS",
      "ST 85 Jamie Vardy", "ST 76 Shinji Okazaki", "ST 72 Leonardo Ulloa@AR",
    ],
  },
  {
    id: "napoli-2023", club: 121, season: "2022–23", year: 2023,
    players: [
      "GK 80 Alex Meret",
      "RB 83 Giovanni Di Lorenzo", "CB 86 Kim Min-jae/Min-jae Kim", "CB 80 Amir Rrahmani", "LB 78 Mário Rui",
      "MF 84 Stanislav Lobotka", "MF 82 André-Frank Zambo Anguissa/Frank Anguissa", "MF 82 Piotr Zieliński", "MF 77 Eljif Elmas",
      "LW 88 Khvicha Kvaratskhelia", "ST 89 Victor Osimhen", "RW 79 Matteo Politano", "ST 77 Giacomo Raspadori",
    ],
  },
  {
    id: "spain-2010", nation: "ES", season: "2008–12", year: 2010,
    players: [
      "GK 91 Iker Casillas", "GK 82 Pepe Reina",
      "RB 87 Sergio Ramos", "CB 86 Gerard Piqué", "CB 88 Carles Puyol", "LB 80 Joan Capdevila", "LB 83 Jordi Alba", "CB 78 Carlos Marchena",
      "MF 87 Sergio Busquets", "MF 88 Xabi Alonso", "MF 93 Xavi/Xavi Hernández", "MF 91 Andrés Iniesta", "MF 85 Cesc Fàbregas", "MF 86 David Silva",
      "LW 89 David Villa", "ST 88 Fernando Torres", "RW 82 Pedro", "ST 80 Fernando Llorente",
    ],
  },
  {
    id: "france-1998", nation: "FR", season: "1998", year: 1998,
    players: [
      "GK 86 Fabien Barthez",
      "RB 87 Lilian Thuram", "CB 88 Marcel Desailly", "CB 86 Laurent Blanc", "LB 85 Bixente Lizarazu", "CB 80 Frank Leboeuf",
      "MF 85 Didier Deschamps", "MF 84 Emmanuel Petit", "MF 80 Christian Karembeu", "MF 93 Zinedine Zidane", "MF 86 Youri Djorkaeff", "MF 79 Patrick Vieira", "MF 80 Robert Pires",
      "LW 80 Thierry Henry", "ST 79 David Trezeguet@FR", "ST 76 Christophe Dugarry", "ST 74 Stéphane Guivarc'h",
    ],
  },
  {
    id: "france-2018", nation: "FR", season: "2018", year: 2018,
    players: [
      "GK 88 Hugo Lloris",
      "RB 79 Benjamin Pavard", "CB 87 Raphaël Varane", "CB 84 Samuel Umtiti", "LB 80 Lucas Hernández/Lucas Hernandez", "CB 80 Presnel Kimpembe",
      "MF 89 N'Golo Kanté", "MF 87 Paul Pogba", "MF 81 Blaise Matuidi", "MF 80 Corentin Tolisso", "LM 81 Thomas Lemar", "MF 82 Nabil Fekir",
      "ST 90 Antoine Griezmann", "RW 87 Kylian Mbappé", "ST 81 Olivier Giroud", "RW 82 Ousmane Dembélé",
    ],
  },
  {
    id: "italy-2006", nation: "IT", season: "2006", year: 2006,
    players: [
      "GK 93 Gianluigi Buffon",
      "RB 87 Gianluca Zambrotta@IT", "CB 91 Fabio Cannavaro", "CB 83 Marco Materazzi@IT", "LB 81 Fabio Grosso", "CB 89 Alessandro Nesta",
      "MF 90 Andrea Pirlo", "MF 87 Gennaro Gattuso", "MF 79 Simone Perrotta", "RM 82 Mauro Camoranesi@IT", "MF 83 Daniele De Rossi",
      "ST 90 Francesco Totti", "ST 86 Luca Toni", "ST 88 Alessandro Del Piero", "ST 82 Alberto Gilardino", "ST 78 Vincenzo Iaquinta",
    ],
  },
  {
    id: "germany-2014", nation: "DE", season: "2014", year: 2014,
    players: [
      "GK 90 Manuel Neuer",
      "RB 88 Philipp Lahm", "CB 85 Jérôme Boateng", "CB 86 Mats Hummels", "LB 81 Benedikt Höwedes", "CB 83 Per Mertesacker",
      "MF 87 Bastian Schweinsteiger", "MF 84 Sami Khedira", "MF 87 Toni Kroos", "MF 86 Mesut Özil", "MF 84 Mario Götze", "MF 79 Christoph Kramer",
      "RW 86 Thomas Müller", "ST 83 Miroslav Klose", "LW 82 André Schürrle", "LW 80 Lukas Podolski",
    ],
  },
  {
    id: "argentina-2022", nation: "AR", season: "2022", year: 2022,
    players: [
      "GK 85 Emiliano Martínez",
      "RB 79 Nahuel Molina", "CB 84 Cristian Romero", "CB 81 Nicolás Otamendi", "LB 78 Nicolás Tagliafico", "CB 82 Lisandro Martínez", "RB 77 Gonzalo Montiel", "LB 76 Marcos Acuña",
      "MF 84 Rodrigo De Paul", "MF 82 Enzo Fernández", "MF 82 Alexis Mac Allister", "MF 79 Leandro Paredes",
      "RW 93 Lionel Messi", "LW 84 Ángel Di María", "ST 82 Julián Álvarez", "ST 85 Lautaro Martínez",
    ],
  },
  {
    id: "portugal-2016", nation: "PT", season: "2016", year: 2016,
    players: [
      "GK 82 Rui Patrício",
      "RB 76 Cédric Soares/Cédric", "CB 85 Pepe", "CB 77 José Fonte", "LB 77 Raphaël Guerreiro",
      "MF 80 William Carvalho", "MF 78 Renato Sanches", "MF 80 João Mário", "MF 79 Adrien Silva", "MF 80 João Moutinho", "MF 77 Danilo Pereira",
      "ST 93 Cristiano Ronaldo", "LW 80 Nani", "RW 79 Ricardo Quaresma", "ST 72 Éder",
    ],
  },
];
