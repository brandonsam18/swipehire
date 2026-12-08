// Skills that job descriptions ask for by name, for skill gaps. These are specific
// things a student can learn and show. The broader list in resume.js can't be used
// here: descriptions mention "environment" and "policy" in nearly every job. Only
// skills that really come up in the descriptions SwipeHire can read are included.
// Each has a `pattern` for job descriptions and resumes (`resume` if a resume may
// write it more loosely), and a small `project` that teaches it. `matchId` is the
// same skill in resume.js, if there is one, so adding it improves match scores.

const skill = (id, name, pattern, project, more = {}) => ({ id, name, pattern, project, ...more });

export const JOB_SKILLS = [
  // Programming languages
  skill("python", "Python", /\bpython\b/i, "Write a script that tidies up something messy on your computer, like renaming a folder of photos by date.", { matchId: "python" }),
  skill("java", "Java", /\bjava\b(?!script)/i, "Build a small text game, like hangman, with at least three classes.", { matchId: "java" }),
  skill("javascript", "JavaScript", /\bjavascript\b/i, "Make a web page with a button that does something fun, like picking what's for dinner.", { matchId: "javascript" }),
  skill("typescript", "TypeScript", /\btypescript\b/i, "Take a small JavaScript project and convert it to TypeScript with no errors left."),
  skill("c-plus-plus", "C++", /\bc\+\+/i, "Write a program that reads a text file and prints its ten most common words.", { matchId: "c-plus-plus" }),
  skill("c-sharp", "C#", /\bc#/i, "Build a console app that tracks a list of tasks and saves it to a file."),
  skill("golang", "Golang", /\bgolang\b|\bGo\b(?=,|\/| or (?:Python|Java|Rust|C))/, "Write a tiny web server that answers with a random quote.", { resume: /\bgolang\b|\bGo\b(?=,|$)/m }),
  skill("rust", "Rust", /\bRust\b/, "Build a command-line guessing game, then add a score that's saved between games."),
  skill("kotlin", "Kotlin", /\bkotlin\b/i, "Make a one-screen Android app, like a tip calculator."),
  skill("swift", "Swift", /\bSwift(?:UI)?\b/, "Make a one-screen iPhone app, like a water tracker."),
  skill("r-programming", "R programming", /\bR\b(?= programming|, (?:Python|SQL|SAS|MATLAB|Stata)|\/Python| (?:or|and) (?:Python|SQL|SAS))|\b(?:Python|SQL|SAS|MATLAB|Stata)(?:,? (?:or|and)|,|\/) ?R\b(?!&)/, "Load a public data set and make three charts that each answer a question.", { resume: /\bR\b(?=,| programming|$)/m }),
  skill("matlab", "MATLAB", /\bmatlab\b/i, "Simulate something that moves, like a bouncing ball, and plot its path."),

  // Software tools
  skill("sql", "SQL", /\b(?:my|postgre)?sql\b/i, "Put a spreadsheet you care about into a database and answer five questions with queries.", { matchId: "sql" }),
  skill("react", "React", /\bReact\b|\breact\.?js\b/, "Build a to-do list that still has your tasks after a refresh.", { resume: /\breact\b/i }),
  skill("node", "Node.js", /\bnode\.?js\b/i, "Build a small API that saves and returns a list of favorite movies."),
  skill("html-css", "HTML and CSS", /\bhtml5?\b|\bcss3?\b/i, "Make a one-page site about yourself that looks good on a phone.", { matchId: "web" }),
  skill("git", "Git", /\bgit\b|\bgithub\b|\bgitlab\b/i, "Put a project on GitHub, make a change on a branch, and merge it with a pull request."),
  skill("linux", "Linux", /\blinux\b|\bunix\b/i, "Use only the terminal for an afternoon, then write a script that backs up a folder."),
  skill("docker", "Docker", /\bdocker\b/i, "Package one of your projects so it runs anywhere with a single command."),
  skill("kubernetes", "Kubernetes", /\bkubernetes\b|\bk8s\b/i, "Run two copies of a small app on your laptop with minikube, then stop one and watch it restart."),
  skill("aws", "AWS", /\baws\b|amazon web services/i, "Put a simple web page online with S3. Set a billing alert first."),
  skill("azure", "Azure", /\bazure\b/i, "Put a simple web app online with a free student account."),
  skill("google-cloud", "Google Cloud", /\bgoogle cloud\b|\bgcp\b/i, "Put a small app online with Cloud Run. Set a billing alert first."),
  skill("rest-apis", "REST APIs", /\brest(?:ful)? apis?\b/i, "Make a page that shows live data from a free API, like today's weather."),
  skill("ci-cd", "CI/CD", /\bci\s?\/\s?cd\b|continuous integration/i, "Set up GitHub Actions to run your tests on every push."),
  skill("pytorch", "PyTorch", /\bpytorch\b/i, "Train a model that recognizes handwritten digits, then try it on your own handwriting."),
  skill("tensorflow", "TensorFlow", /\btensorflow\b/i, "Train a model that tells two kinds of pictures apart."),
  skill("pandas", "pandas and NumPy", /\bpandas\b|\bnumpy\b/i, "Clean up a messy public data set and find one surprising thing in it."),
  skill("spark", "Spark", /\b(?:Apache |Py)?Spark\b/, "Count the most common words in a large text file with PySpark."),
  skill("tableau", "Tableau", /\btableau\b/i, "Make a dashboard about something you follow, like a sports team, with Tableau Public."),
  skill("power-bi", "Power BI", /\bpower ?bi\b/i, "Turn a spreadsheet into a one-page report with three charts and a filter."),
  skill("verilog", "Verilog", /\b(?:system)?verilog\b|\bvhdl\b/i, "Design a traffic light controller and test it in a free simulator."),
  skill("arduino", "Microcontrollers", /\bmicrocontrollers?\b|\barduino\b|\braspberry pi\b/i, "Build a night light that turns on when the room gets dark, or simulate one in Tinkercad."),
  skill("ros", "ROS", /\bROS ?2?\b|robot operating system/, "Drive a simulated robot around a room with the turtlesim tutorial."),

  // Engineering
  skill("solidworks", "SolidWorks", /\bsolidworks\b/i, "Model something on your desk, like a mug, with real measurements."),
  skill("gis", "GIS", /\bgis\b|\barcgis\b/i, "Map something in your town, like its parks, with the free QGIS app."),

  // Business
  skill("excel", "Excel", /\bExcel\b/, "Build a budget for your semester with formulas, a pivot table, and a chart.", { matchId: "excel", resume: /\bexcel\b/i }),
  skill("powerpoint", "PowerPoint", /\bpower ?point\b/i, "Make a five-slide pitch for an idea you like, and present it to a friend."),
  skill("salesforce", "Salesforce", /\bsalesforce\b/i, "Finish a beginner trail on Trailhead, Salesforce's free learning site."),
  skill("jira", "Jira", /\bjira\b/i, "Plan one of your class projects on a free Jira board and move every card to Done."),

  // Design
  skill("figma", "Figma", /\bfigma\b/i, "Redesign one screen of an app that annoys you."),
];
