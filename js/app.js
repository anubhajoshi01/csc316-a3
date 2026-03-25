// app.js - Scrollable 500-word word cloud with stopwords and character filter



// --- Stopwords list ---
const stopwords = new Set([
  "the", "and", "you", "a", "an", "to", "of", "in", "it", "is", "for",
  "on", "at", "with", "that", "this", "i", "me", "my", "we", "our",
  "he", "she", "they", "them", "as", "but", "by", "from", "or", "be",
  "so", "if", "not", "do", "does", "did", "are", "was", "were", "all",
  "no", "yes", "your", "their", "its", "then", "than", "into", "about", "must", "have", "his",
  "him", "what", "when", "can", "how", "don", "will", "where", "get", "there", "let", "like",
  "her", "got", "would", "had", "has", "gonna", "been", "gotta", "could", "wanna",
  "these", "hey", "something", "someone", "mine", "dat", "know", "who", "see", "just", "say",
  "said", "one", "down", "way", "back", "around", "out", "away", "man", "another",
  "more", "take", "need", "now", "new"
]);


const svg = d3.select("#center svg");
const tooltip = d3.select(".tooltip");
const characterList = d3.select("#character-list");
const lyricsList = d3.select("#lyrics-list");

const width = +svg.node().getBoundingClientRect().width;

// --- Allowed characters ---
const allowedCharacters = [
    "ANY",
    "ANGELICA",
    "BURR",
    "ELIZA",
    "HAMILTON",
    "JEFFERSON",
    "KING GEORGE",
    "LAFAYETTE",
    "LAURENS",
    "MADISON",
    "WASHINGTON",
    "PHILIP"
];

// --- Character colors (YOUR MAP) ---
const characterColors = {
    "ANY": "#000000",
    "ANGELICA": "#ff6b6b",
    "BURR": "#4ecdc4",
    "ELIZA": "#f7b267",
    "HAMILTON": "#5e60ce",
    "JEFFERSON": "#9d4edd",
    "KING GEORGE": "#f72585",
    "LAFAYETTE": "#00bbf9",
    "LAURENS": "#90be6d",
    "MADISON": "#f9844a",
    "WASHINGTON": "#43aa8b",
    "PHILIP": "#ffd166"
};

// --- Load CSV ---
d3.csv("data/ham_lyrics.csv").then(data => {

  const wordMap = {};
  const characterWordCount = {};

  allowedCharacters.forEach(c => characterWordCount[c] = 0);

  data.forEach(d => {
    const speaker = d.speaker
      .trim()
      .toUpperCase()
      .replace(/\s+/g, " ");

    if (!allowedCharacters.includes(speaker) || speaker === "ANY") return;

    const words = d.lines.split(/\W+/).filter(w => w.length > 0);
    characterWordCount[speaker] += words.length;

    words.forEach(w => {
      const key = w.toLowerCase();

      if (w.length > 2 && !stopwords.has(key)) {

        if (!wordMap[key]) {
          wordMap[key] = {
            word: key,
            count: 0,
            speakers: new Set(),
            speakerCounts: {},
            lines: []
          };
        }

        wordMap[key].count += 1;
        wordMap[key].speakers.add(speaker);

        if (!wordMap[key].speakerCounts[speaker]) {
          wordMap[key].speakerCounts[speaker] = 0;
        }
        wordMap[key].speakerCounts[speaker] += 1;

        wordMap[key].lines.push({
          song: d.title,
          line: d.lines,
          speaker: speaker
        });
      }
    });
  });

  const allWords = Object.values(wordMap);

  function updateWords(characterFilter) {
    const filterName = characterFilter.trim().toUpperCase();

    let filteredWords = allWords.filter(d =>
      filterName === "ANY" || d.speakers.has(filterName)
    );

    filteredWords.sort((a, b) => b.count - a.count);
    filteredWords = filteredWords.slice(0, 200);

    const fontScale = d3.scaleLinear()
      .domain([0, d3.max(filteredWords, d => d.count)])
      .range([12, 60]);

    svg.selectAll("*").remove();

    const layout = d3.layout.cloud()
      .size([width, 500])
      .words(filteredWords.map(d => ({
        text: d.word,
        size: fontScale(d.count),
        data: d
      })))
      .padding(3)
      .rotate(() => (Math.random() > 0.8 ? 90 : 0))
      .fontSize(d => d.size)
      .on("end", draw);

    layout.start();

    function draw(words) {
      svg
        .attr("width", width)
        .attr("height", 500)
        .append("g")
        .attr("transform", `translate(${width / 2}, 250)`)
        .selectAll("text")
        .data(words)
        .enter()
        .append("text")
        .style("font-size", d => d.size + "px")
        .style("fill", d => {
          const counts = d.data.speakerCounts;

          let maxCount = 0;
          let topSpeakers = [];

          for (const s in counts) {
            if (counts[s] > maxCount) {
              maxCount = counts[s];
              topSpeakers = [s];
            } else if (counts[s] === maxCount) {
              topSpeakers.push(s);
            }
          }

          if (topSpeakers.length > 1) {
            return characterColors["ANY"];
          }

          return characterColors[topSpeakers[0]] || characterColors["ANY"];
        })
        .attr("text-anchor", "middle")
        .attr("transform", d =>
          `translate(${d.x},${d.y}) rotate(${d.rotate})`
        )
        .text(d => d.text)
        .style("cursor", "pointer")

        .on("mouseover", (event, d) => {
          const original = d.data;
          tooltip.style("opacity", 1)
            .html(`<strong>${original.word}</strong><br/>
                   Count: ${original.count}<br/>
                   Speakers: ${[...original.speakers].join(", ")}`)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY + 10) + "px");
        })
        .on("mouseout", () => tooltip.style("opacity", 0))

        .on("click", (event, d) => {
          const original = d.data;
          lyricsList.html("");

          const grouped = d3.group(original.lines, d => d.song);

          grouped.forEach((lines, song) => {

            lyricsList.append("div")
              .style("font-weight", "bold")
              .style("margin-top", "10px")
              .text(song);

            lines.forEach(l => {
              lyricsList.append("div")
                .style("color", characterColors[l.speaker] || "#fff")
                .text(`${l.speaker}: ${l.line}`);
            });

            lyricsList.append("div")
              .style("height", "10px");
          });
        });
    }
  }

  const sortedCharacters = allowedCharacters
    .filter(c => c !== "ANY")
    .sort((a, b) => characterWordCount[b] - characterWordCount[a]);

  sortedCharacters.unshift("ANY");

  characterList.selectAll("div")
    .data(sortedCharacters)
    .enter()
    .append("div")
    .attr("class", "character")
    .html(d => d === "ANY" ? "ANY" : `${d} (${characterWordCount[d]})`)
    .style("color", d => characterColors[d] || "#fff")
    .on("click", function(event, d) {
      d3.selectAll(".character").classed("active", false);
      d3.select(this).classed("active", true);
      updateWords(d);
    });

  updateWords("ANY");
  lyricsList.html("<em>Click a word to see lines here</em>");
});