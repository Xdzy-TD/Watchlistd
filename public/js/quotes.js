/**
 * Curated Iconic Movie Quotes Engine for Audience Engagement
 * Pure Vanilla ES6 module (decoupled from DOM for fast unit testing).
 */

export const MOVIE_QUOTES = [
  {
    id: 'shawshank',
    quote: 'Hope is a good thing, maybe the best of things, and no good thing ever dies.',
    film: 'The Shawshank Redemption',
    director: 'Frank Darabont',
    year: 1994,
    character: 'Andy Dufresne',
  },
  {
    id: 'godfather',
    quote: 'I’m gonna make him an offer he can’t refuse.',
    film: 'The Godfather',
    director: 'Francis Ford Coppola',
    year: 1972,
    character: 'Vito Corleone',
  },
  {
    id: 'casablanca',
    quote: 'Here’s looking at you, kid.',
    film: 'Casablanca',
    director: 'Michael Curtiz',
    year: 1942,
    character: 'Rick Blaine',
  },
  {
    id: 'interstellar',
    quote: 'We used to look up at the sky and wonder at our place in the stars.',
    film: 'Interstellar',
    director: 'Christopher Nolan',
    year: 2014,
    character: 'Cooper',
  },
  {
    id: 'blade-runner',
    quote: 'All those moments will be lost in time, like tears in rain.',
    film: 'Blade Runner',
    director: 'Ridley Scott',
    year: 1982,
    character: 'Roy Batty',
  },
  {
    id: 'in-the-mood',
    quote: 'He remembers those vanished years. As though looking through a dusty window pane.',
    film: 'In the Mood for Love',
    director: 'Wong Kar-wai',
    year: 2000,
    character: 'Closing Epigraph',
  },
  {
    id: 'lotr-fellowship',
    quote: 'All we have to decide is what to do with the time that is given us.',
    film: 'The Lord of the Rings: The Fellowship of the Ring',
    director: 'Peter Jackson',
    year: 2001,
    character: 'Gandalf',
  },
  {
    id: 'spirited-away',
    quote: 'Once you’ve met someone, you never really forget them.',
    film: 'Spirited Away',
    director: 'Hayao Miyazaki',
    year: 2001,
    character: 'Zeniba',
  },
  {
    id: 'parasite',
    quote: 'You know what kind of plan never fails? No plan. No plan at all.',
    film: 'Parasite',
    director: 'Bong Joon-ho',
    year: 2019,
    character: 'Ki-taek',
  },
  {
    id: 'dark-knight',
    quote: 'Some men aren’t looking for anything logical. Some men just want to watch the world burn.',
    film: 'The Dark Knight',
    director: 'Christopher Nolan',
    year: 2008,
    character: 'Alfred Pennyworth',
  },
  {
    id: 'truman',
    quote: 'In case I don’t see ya, good afternoon, good evening, and good night.',
    film: 'The Truman Show',
    director: 'Peter Weir',
    year: 1998,
    character: 'Truman Burbank',
  },
  {
    id: 'cinema-paradiso',
    quote: 'Whatever you end up doing, love it. The way you loved the projection booth when you were a little squirt.',
    film: 'Cinema Paradiso',
    director: 'Giuseppe Tornatore',
    year: 1988,
    character: 'Alfredo',
  },
  {
    id: 'eternal-sunshine',
    quote: 'Blessed are the forgetful, for they get the better even of their blunders.',
    film: 'Eternal Sunshine of the Spotless Mind',
    director: 'Michel Gondry',
    year: 2004,
    character: 'Mary',
  },
  {
    id: 'good-will-hunting',
    quote: 'People call those imperfections, but no, that’s the good stuff.',
    film: 'Good Will Hunting',
    director: 'Gus Van Sant',
    year: 1997,
    character: 'Sean Maguire',
  },
  {
    id: 'dead-poets',
    quote: 'No matter what anybody tells you, words and ideas can change the world.',
    film: 'Dead Poets Society',
    director: 'Peter Weir',
    year: 1989,
    character: 'John Keating',
  },
  {
    id: 'dune',
    quote: 'I must not fear. Fear is the mind-killer.',
    film: 'Dune',
    director: 'Denis Villeneuve',
    year: 2021,
    character: 'Paul Atreides',
  },
  {
    id: 'whiplash',
    quote: 'There are no two words in the English language more harmful than “good job.”',
    film: 'Whiplash',
    director: 'Damien Chazelle',
    year: 2014,
    character: 'Terence Fletcher',
  },
  {
    id: '2001',
    quote: 'Open the pod bay doors, HAL.',
    film: '2001: A Space Odyssey',
    director: 'Stanley Kubrick',
    year: 1968,
    character: 'Dave Bowman',
  },
  {
    id: 'seven-samurai',
    quote: 'Danger always strikes when everything seems fine.',
    film: 'Seven Samurai',
    director: 'Akira Kurosawa',
    year: 1954,
    character: 'Kambei Shimada',
  },
  {
    id: 'goodfellas',
    quote: 'As far back as I can remember, I always wanted to be a gangster.',
    film: 'GoodFellas',
    director: 'Martin Scorsese',
    year: 1990,
    character: 'Henry Hill',
  },
];

export const CINEMA_REFLECTIONS = [
  {
    quote: 'Cinema is a matter of what’s in the frame and what’s out.',
    attribution: 'Martin Scorsese',
  },
  {
    quote: 'Film is a mosaic made of time.',
    attribution: 'Andrei Tarkovsky',
  },
  {
    quote: 'The cinema is not a slice of life, but a piece of cake.',
    attribution: 'Alfred Hitchcock',
  },
  {
    quote: 'Movies are like a machine that generates empathy.',
    attribution: 'Roger Ebert',
  },
  {
    quote: 'Every cut is a lie. It’s never true, yet somehow it reveals the truth.',
    attribution: 'Akira Kurosawa',
  },
  {
    quote: 'Cinema is the most beautiful fraud in the world.',
    attribution: 'Jean-Luc Godard',
  },
];

export function getNextQuoteIndex(currentIndex, total = MOVIE_QUOTES.length) {
  if (total <= 1) return 0;
  return (Math.max(0, Number(currentIndex) || 0) + 1) % total;
}

export function getPrevQuoteIndex(currentIndex, total = MOVIE_QUOTES.length) {
  if (total <= 1) return 0;
  return ((Number(currentIndex) || 0) - 1 + total) % total;
}

/**
 * Finds an exact iconic quote for a given film title, or deterministically selects
 * a fitting cinema reflection seeded by film id/title so every film page carries
 * an engaging quote without repetition.
 */
export function getQuoteForFilm(movie) {
  if (!movie) {
    const first = MOVIE_QUOTES[0];
    return {
      quote: first.quote,
      attribution: `${first.character} · ${first.film} (${first.year})`,
      isFilmQuote: true,
    };
  }
  const titleLower = String(movie.title || '').trim().toLowerCase();
  const exact = MOVIE_QUOTES.find((q) => q.film.toLowerCase() === titleLower);
  if (exact) {
    return {
      quote: exact.quote,
      attribution: exact.character
        ? `${exact.character} · ${exact.film} (${exact.year})`
        : `${exact.film} (${exact.year})`,
      isFilmQuote: true,
    };
  }
  const seed = Math.abs(Number(movie.id) || titleLower.length);
  const reflection = CINEMA_REFLECTIONS[seed % CINEMA_REFLECTIONS.length];
  return {
    quote: reflection.quote,
    attribution: reflection.attribution,
    isFilmQuote: false,
  };
}
