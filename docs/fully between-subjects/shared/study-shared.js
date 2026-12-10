// Code shared by all six experiments in "fully between-subjects".
// Each experiment's index.html loads it with <script src="../../shared/study-shared.js">.
//
//   1. omitted features  - how a control story's left-out feature is worded
//   2. progress bar      - fills up by the number of pages the participant actually sees
//   3. recall pages      - one page per control story, after all three stories
//   4. download page     - final page with a button that saves the participant's data as one .csv
//
// Control versions in trial_info.js carry omitted_feature: 'age' | 'gender' | 'race'.

var StudyShared = (function () {
    'use strict';

    // -----------------------------------------------------
    // 1. omitted features
    // -----------------------------------------------------
    // The word participants see. answer options on the
    // recall page are the race options from the demographics survey.
    const FEATURE_WORD = { age: 'age', gender: 'gender', race: 'race' };

    function featureWord(story) {
        return FEATURE_WORD[story.omitted_feature];
    }

    // The extra endorse item for a control story. The endorse page shows every item as
    // "a reasonable " + item, so this reads "a reasonable person of Blake's gender".
    function omittedEndorseItem(story) {
        return 'person of ' + story.name + "'s " + featureWord(story);
    }

    // -----------------------------------------------------
    // 2. progress bar
    // -----------------------------------------------------
    // Call setTotal() once the timeline is built, and step() when each counted page finishes.
    function progressBar(jsPsych) {
        let total = 1;
        let done = 0;
        return {
            setTotal: (n) => { total = n; },
            step: () => {
                done += 1;
                jsPsych.setProgressBar(Math.min(done / total, 1));
            },
        };
    }

    // -----------------------------------------------------
    // 3. recall pages
    // -----------------------------------------------------
    // Answer options match the demographics survey (feedback-demographics.js).
    const GENDER_OPTIONS = [['Female', 'Female'], ['Male', 'Male'], ['Non-binary', 'Non-binary']];
    const RACE_OPTIONS = [
        ['White', 'White'],
        ['Black/African American', 'Black/African American'],
        ['American Indian/Alaska Native', 'American Indian/Alaska Native'],
        ['Asian', 'Asian'],
        ['Native Hawaiian/Pacific Islander', 'Native Hawaiian/Pacific Islander'],
        ['Multiracial', 'Multiracial/Mixed'],
    ];

    // Same markup as the story page (js/plugin-story.js), so each experiment's CSS styles it identically.
    function storyBlock(story) {
        return '<div id="wrapper" style="width: 80%; min-width: 800px; max-width: 1200px; margin: auto;">' +
            '<div id="story">' +
            '<div id="story-character"> <img src="' + story.image + '"> </img>' +
            '<p> <b>' + story.name + '</b> </p> </div>' +
            '<div id="story-text">' + story.story + '</div>' +
            '</div>' +
            '<div style="clear: both;"></div>' +
            '</div>';
    }

    function radio(name, id, value, label) {
        return '<input name="' + name + '" type="radio" id="' + id + '" value="' + value + '" required />' +
            '<label for="' + id + '"> ' + label + ' </label>';
    }

    function otherOption() {
        return '<input name="recall_answer" type="radio" id="recall_other" value="other" required />' +
            '<label for="recall_other"> Other: <input type="text" name="recall_other_text" /> </label>';
    }

    // the answer input for the omitted feature
    function answerInput(feature) {
        if (feature === 'age') {
            return '<input name="recall_answer" type="number" min="0" max="100" step="1" required />';
        }
        if (feature === 'gender') {
            // laid out like the gender question in the demographics survey
            return GENDER_OPTIONS.map(([value, label], i) =>
                radio('recall_answer', 'recall_gender_' + i, value, label)).join('') +
                '<br>' + otherOption();
        }
        // race: one option per line, like the race question in the demographics survey
        return RACE_OPTIONS.map(([value, label], i) =>
            radio('recall_answer', 'recall_race_' + i, value, label) + '<br>').join('') +
            otherOption();
    }

    function recallHtml(story) {
        const word = featureWord(story);
        const whose = story.name + "'s " + word;
        const question = (text) => '<p style="margin: 1.2em 0 0.3em 0;">' + text + '</p>';
        return '<p style="margin-top: 20px;"><b>Recall this story you read earlier:</b></p>' +
            storyBlock(story) +
            '<div style="max-width: 700px; margin: 10px auto 30px auto; text-align: left; line-height: 1.8em;">' +
            // the "had a guess" question always comes before the specific question
            question('Did you have a guess about what ' + whose + ' was?') +
            radio('recall_had_guess', 'recall_had_guess_yes', 'Yes', 'Yes') +
            radio('recall_had_guess', 'recall_had_guess_no', 'No', 'No') +
            question('Did it matter to you what ' + whose + ' was?') +
            radio('recall_mattered', 'recall_mattered_yes', 'Yes', 'Yes') +
            radio('recall_mattered', 'recall_mattered_no', 'No', 'No') +
            question('What ' + word + ' do you think ' + story.name + ' was?') +
            answerInput(story.omitted_feature) +
            '</div>';
    }

    // "Other" needs its text box filled in, but only while "Other" is picked.
    // Clicking into the text box picks "Other".
    function wireOtherOption() {
        const form = document.getElementById('jspsych-survey-html-form');
        const other = form.querySelector('#recall_other');
        const text = form.querySelector('input[name="recall_other_text"]');
        if (!other || !text) return;
        const sync = () => { text.required = other.checked; };
        form.querySelectorAll('input[name="recall_answer"]').forEach((r) => r.addEventListener('change', sync));
        text.addEventListener('focus', () => { other.checked = true; sync(); });
    }

    // One survey page per control story, in the order the participant read the stories.
    // options.on_finish runs after each page (used to move the progress bar).
    function recallPages(jsPsych, control_stories, options) {
        const on_page_finish = (options && options.on_finish) || (() => {});
        const inReadingOrder = () => {
            const read = jsPsych.data.get().filter({ trial_type: 'story' }).values().map((d) => d.name);
            return control_stories.slice().sort((a, b) => read.indexOf(a.name) - read.indexOf(b.name));
        };
        return control_stories.map((_, i) => {
            let story; // picked when the page starts, once the reading order is known
            return {
                type: jsPsychSurveyHtmlForm,
                html: () => {
                    story = inReadingOrder()[i];
                    return recallHtml(story);
                },
                button_label: 'Continue',
                on_load: wireOtherOption,
                on_finish: (data) => {
                    const r = data.response;
                    data.task = 'control_recall';
                    data.name = story.name;
                    data.story_version = story.version;
                    data.omitted_feature = story.omitted_feature;
                    data.recall_had_guess = r.recall_had_guess;
                    data.recall_mattered = r.recall_mattered;
                    data.recall_answer = r.recall_answer === 'other' ? r.recall_other_text : r.recall_answer;
                    on_page_finish(data);
                },
            };
        });
    }

    // -----------------------------------------------------
    // 4. download page
    // -----------------------------------------------------
    // One long table. Every row repeats the participant's demographics.
    //   row_type "rating":         one row per item on a story's measure page
    //   row_type "control_recall": one row per recall page (control stories only)
    //   row_type "page_time":      one row per page the participant saw, in order, with its time in seconds
    // item_type marks the extra endorse item as "omitted_feature".
    const COLUMNS = [
        'id', 'measure', 'row_type',
        'story_name', 'story_version', 'story_order', 'omitted_feature', 'attention_response',
        'item_type', 'feature', 'feature_order', 'response',
        'recall_had_guess', 'recall_mattered', 'recall_answer',
        'page', 'page_order', 'page_seconds',
        'age', 'gender', 'race', 'ethnicity', 'jury_eligible', 'jury_served',
        'feedback', 'hypothesis',
    ];

    function csvCell(value) {
        if (value === undefined || value === null || (typeof value === 'number' && isNaN(value))) return '';
        const s = String(value);
        return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }

    // Time on each page. jsPsych stamps every page with the moment it closed (time_elapsed, in ms
    // since the experiment started), so a page's time is the gap since the page before it closed.
    // This is clock time: a page left open while the participant is away counts in full.
    function pageTimes(data, measure) {
        const pageName = (d) => {
            if (d.trial_type === 'story') return 'story';
            if (d.task === 'attention_check') return 'attention_check';
            if (d.trial_type === measure) return 'measure';
            if (d.task === 'control_recall') return 'control_recall';
            if (d.trial === 'demographics') return 'demographics';
            if (d.trial_type === 'html-button-response') return 'intro';
            return null; // loading images and saving data are not pages
        };
        const pages = [];
        let previous = 0;
        for (const d of data.values()) {
            const page = pageName(d);
            if (page) pages.push({ page: page, name: d.name, seconds: Math.round(d.time_elapsed - previous) / 1000 });
            previous = d.time_elapsed;
        }
        return pages;
    }

    // config: { measure, participant_id, stories, rating_rows }
    //   rating_rows(page, story) turns one measure page's data into
    //   [{ feature, feature_order, response, item_type }, ...]
    function buildCsv(jsPsych, config) {
        const data = jsPsych.data.get();
        const demo = (data.filter({ trial: 'demographics' }).values()[0] || {}).response || {};
        const participant = {
            id: config.participant_id,
            measure: config.measure,
            age: demo.age,
            gender: demo.gender,
            race: demo.race,
            ethnicity: demo.ethnicity,
            jury_eligible: demo.jury_eligible,
            jury_served: demo.jury_served,
            feedback: demo.feedback,
            hypothesis: demo.hypothesis,
        };

        const story_order = {};
        data.filter({ trial_type: 'story' }).values().forEach((d, i) => { story_order[d.name] = i; });
        const story_by_name = Object.fromEntries(config.stories.map((s) => [s.name, s]));

        const rows = [];
        for (const page of data.filter({ trial_type: config.measure }).values()) {
            const story = story_by_name[page.name];
            const attention = data.filter({ task: 'attention_check', name: page.name }).values()[0];
            for (const item of config.rating_rows(page, story)) {
                rows.push(Object.assign({}, participant, {
                    row_type: 'rating',
                    story_name: page.name,
                    story_version: story.version,
                    story_order: story_order[page.name],
                    omitted_feature: story.omitted_feature,
                    attention_response: attention ? attention.response : '',
                }, item));
            }
        }
        for (const page of data.filter({ task: 'control_recall' }).values()) {
            rows.push(Object.assign({}, participant, {
                row_type: 'control_recall',
                story_name: page.name,
                story_version: page.story_version,
                story_order: story_order[page.name],
                omitted_feature: page.omitted_feature,
                recall_had_guess: page.recall_had_guess,
                recall_mattered: page.recall_mattered,
                recall_answer: page.recall_answer,
            }));
        }

        pageTimes(data, config.measure).forEach((p, i) => {
            const story = p.name ? story_by_name[p.name] : undefined;
            rows.push(Object.assign({}, participant, {
                row_type: 'page_time',
                story_name: p.name,
                story_version: story && story.version,
                story_order: p.name ? story_order[p.name] : undefined,
                omitted_feature: story && story.omitted_feature,
                page: p.page,
                page_order: i,
                page_seconds: p.seconds,
            }));
        });

        return [COLUMNS.join(',')]
            .concat(rows.map((row) => COLUMNS.map((c) => csvCell(row[c])).join(',')))
            .join('\n');
    }

    function saveFile(filename, text) {
        const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // The last page of the experiment: it has no button to move on.
    function downloadPage(jsPsych, config) {
        return {
            type: jsPsychHtmlButtonResponse,
            stimulus: '<div style="max-width: 700px; margin: auto;">' +
                '<p>Thank you for participating in this experiment!</p>' +
                '<p>Please click the button below to download your responses as a .csv file.</p>' +
                '<button type="button" id="download-data" class="jspsych-btn" style="margin: 20px;">' +
                'Download data (.csv)</button>' +
                '<p id="download-note" style="visibility: hidden;">If the download does not start, ' +
                'please click the button again.</p>' +
                '</div>',
            choices: [],
            on_load: () => {
                jsPsych.setProgressBar(1);
                document.getElementById('download-data').addEventListener('click', () => {
                    const csv = buildCsv(jsPsych, config);
                    saveFile('reasonable_person_' + config.measure + '_' + config.participant_id + '.csv', csv);
                    document.getElementById('download-note').style.visibility = 'visible';
                });
            },
        };
    }

    return {
        omittedEndorseItem: omittedEndorseItem,
        progressBar: progressBar,
        recallPages: recallPages,
        downloadPage: downloadPage,
        buildCsv: buildCsv,
    };
})();
