// Code shared by all six experiments (loaded from each index.html via ../../shared/study-common.js):
//   - which feature each protagonist's control story omits
//   - the progress bar (counted from the pages the participant will actually see)
//   - the recall page shown once per control story
//   - the combined .csv download page
var StudyCommon = (function () {
    'use strict';

    // The feature left out of each protagonist's control story.
    //   key:   the demographic field the recall page asks about
    //   label: the word participants see
    const OMITTED = {
        Blake: { key: 'gender', label: 'gender' },
        Jamie: { key: 'race', label: 'ethnicity' },
        Jordan: { key: 'age', label: 'age' },
    };

    // selected_stories entries look like { name: 'Blake', version: 'Blake_control', ... }
    function omittedFeature(story) {
        return /_control$/.test(story.version) ? OMITTED[story.name] || null : null;
    }

    function controlStories(stories) {
        return stories.filter((s) => omittedFeature(s));
    }

    // "person of Blake's gender" (the endorse page prefixes it with "a reasonable ")
    function endorsePhrase(story) {
        const omitted = omittedFeature(story);
        return omitted ? "person of " + story.name + "'s " + omitted.label : null;
    }

    // -----------------------------------------------------
    // progress bar
    // -----------------------------------------------------
    function progressTracker(jsPsych, totalPages) {
        let completed = 0;
        return function updateProgress() {
            completed += 1;
            jsPsych.setProgressBar(Math.min(1, completed / totalPages));
        };
    }

    // -----------------------------------------------------
    // recall page (one per control story, after all stories, before demographics)
    // -----------------------------------------------------
    const RACES = [
        ['White', 'White'],
        ['Black/African American', 'Black/African American'],
        ['American Indian/Alaska Native', 'American Indian/Alaska Native'],
        ['Asian', 'Asian'],
        ['Native Hawaiian/Pacific Islander', 'Native Hawaiian/Pacific Islander'],
        ['Multiracial', 'Multiracial/Mixed'],
    ];
    const GENDERS = [['Female', 'Female'], ['Male', 'Male'], ['Non-binary', 'Non-binary']];

    // same markup as the story page; `inline` is for the experiment whose story page uses inline styles
    function storyBlock(story, layout) {
        if (layout === 'inline') {
            return '<div id="wrapper" style="width: 80%; min-width: 800px; max-width: 1200px; margin: auto;">' +
                '<div id="story" style="height: auto;">' +
                '<div id="story-character" style="width: 130px; float: left; text-align: center;">' +
                '<img src="' + story.image + '" style="width: 120px; height: auto;"> </img>' +
                '<p> <b>' + story.name + '</b> </p> </div>' +
                '<div id="story-text" style="margin-left: 160px; text-align: left; line-height: auto;">' +
                story.story + '</div></div></div>';
        }
        return '<div id="wrapper" style="width: 80%; min-width: 800px; max-width: 1200px; margin: auto;">' +
            '<div id="story">' +
            '<div id="story-character"><img src="' + story.image + '"> </img>' +
            '<p> <b>' + story.name + '</b> </p> </div>' +
            '<div id="story-text">' + story.story + '</div></div></div>';
    }

    function radioGroup(name, options, otherName) {
        let html = '';
        options.forEach(([value, label], i) => {
            html += '<label style="display:block; margin: 2px 0;"><input type="radio" name="' + name +
                '" value="' + value + '" required> ' + label + '</label>';
        });
        if (otherName) {
            html += '<label style="display:block; margin: 2px 0;"><input type="radio" name="' + name +
                '" value="other" required> Other: <input type="text" name="' + otherName + '"></label>';
        }
        return html;
    }

    function answerInput(key) {
        if (key === 'age') {
            return '<input type="number" name="recall_age" min="0" max="100" step="1" required style="width: 6em;">';
        }
        if (key === 'gender') return radioGroup('recall_gender', GENDERS, 'recall_gender_other');
        return radioGroup('recall_race', RACES, 'recall_race_other');
    }

    function recallHtml(story, layout) {
        const { key, label } = omittedFeature(story);
        const who = story.name + "'s " + label;
        return '<div style="max-width: 900px; margin: 20px auto; text-align: left;">' +
            '<p><b>Recall this story you read earlier:</b></p>' +
            storyBlock(story, layout) +
            '<div style="clear: both;"></div>' +
            '<div style="max-width: 600px; margin: 30px auto 10px auto;">' +
            // the guess question always comes before the specific question
            '<p>I had a guess what ' + who + ' was:</p>' +
            radioGroup('recall_guess', [['Yes', 'Yes'], ['No', 'No']]) +
            '<p style="margin-top: 1.5em;">What ' + label + ' do you think ' + story.name + ' was?</p>' +
            answerInput(key) +
            '<p style="margin-top: 1.5em;">It mattered to me what ' + who + ' was:</p>' +
            radioGroup('recall_mattered', [['Yes', 'Yes'], ['No', 'No']]) +
            '</div></div>';
    }

    // "Other" needs its text box filled in, but only while "Other" is selected
    function requireOtherText(form, group) {
        const other = form.querySelector('[name="' + group + '_other"]');
        if (!other) return;
        const sync = () => {
            const checked = form.querySelector('input[name="' + group + '"]:checked');
            other.required = !!checked && checked.value === 'other';
        };
        form.querySelectorAll('input[name="' + group + '"]').forEach((r) => r.addEventListener('change', sync));
        sync();
    }

    function recallTimeline(jsPsych, stories, options) {
        const layout = options.storyLayout || 'default';
        const updateProgress = options.updateProgress || (() => {});

        // the recall pages follow the order in which the participant read the stories
        function readOrder() {
            const seen = jsPsych.data.get().filter({ trial_type: 'story' }).values().map((d) => d.name);
            return stories.slice().sort((a, b) => seen.indexOf(a.name) - seen.indexOf(b.name));
        }

        return {
            timeline: stories.map((_, k) => {
                let story = null;
                return {
                    type: jsPsychSurveyHtmlForm,
                    html: () => {
                        story = readOrder()[k];
                        return recallHtml(story, layout);
                    },
                    button_label: 'Next',
                    on_load: () => {
                        const form = document.getElementById('jspsych-survey-html-form');
                        requireOtherText(form, 'recall_gender');
                        requireOtherText(form, 'recall_race');
                    },
                    on_finish: (data) => {
                        const { key } = omittedFeature(story);
                        const r = data.response;
                        const raw = r['recall_' + key];
                        const answer = raw === 'other' ? r['recall_' + key + '_other'] : raw;
                        data.task = 'control_recall';
                        data.name = story.name;
                        data.story_version = story.version;
                        data.recall = {
                            attribute: key,
                            guess: r.recall_guess,
                            answer: answer,
                            mattered: r.recall_mattered,
                        };
                        updateProgress();
                    },
                };
            }),
        };
    }

    // -----------------------------------------------------
    // combined .csv download
    // -----------------------------------------------------
    function cell(value) {
        if (value === undefined || value === null) return '';
        if (typeof value === 'number') return String(value);
        return '"' + String(value).replace(/"/g, '""') + '"';
    }

    const COLUMNS = [
        'participant_id', 'measure', 'row_type', 'story_name', 'story_order', 'story_version',
        'omitted_feature', 'attention_response', 'feature', 'feature_order', 'response', 'item_tag',
        'recall_had_guess', 'recall_answer', 'recall_mattered',
        'age', 'gender', 'race', 'ethnicity', 'jury_eligible', 'jury_served',
        'time_on_page_sec', 'feedback', 'hypothesis',
    ];

    // one long table: a `rating` row per rated feature and a `control_recall` row per control story.
    // The demographics repeat on every row so each row can be analysed on its own.
    function buildCsv(jsPsych, config, participantId) {
        const demographics = (jsPsych.data.get().filter({ trial: 'demographics' }).values()[0] || {}).response || {};
        const participant = {
            age: demographics.age,
            gender: demographics.gender,
            race: demographics.race,
            ethnicity: demographics.ethnicity,
            jury_eligible: demographics.jury_eligible,
            jury_served: demographics.jury_served,
            time_on_page_sec: TimeMe.getTimeOnPageInSeconds('page'),
            feedback: demographics.feedback,
            hypothesis: demographics.hypothesis,
        };
        const storyOrder = {};
        jsPsych.data.get().filter({ trial_type: 'story' }).values().forEach((d, i) => { storyOrder[d.name] = i; });
        const storyByName = Object.fromEntries(config.stories.map((s) => [s.name, s]));

        const rows = [];
        const addRow = (row) => rows.push(COLUMNS.map((c) => cell({
            participant_id: participantId, measure: config.measure, ...participant, ...row,
        }[c])).join(','));

        for (const page of jsPsych.data.get().filter({ trial_type: config.measure }).values()) {
            const story = storyByName[page.name];
            const omitted = omittedFeature(story);
            const attention = jsPsych.data.get().filter({ task: 'attention_check', name: page.name }).values()[0];
            for (const item of config.extractRows(page)) {
                addRow({
                    row_type: 'rating',
                    story_name: page.name,
                    story_order: storyOrder[page.name],
                    story_version: story.version,
                    omitted_feature: omitted ? omitted.key : '',
                    attention_response: attention ? attention.response : '',
                    feature: item.feature,
                    feature_order: item.feature_order,
                    response: item.response,
                    // marks the extra rating about the feature the control story left out
                    item_tag: omitted && item.feature === endorsePhrase(story) ? 'omitted_feature_control' : '',
                });
            }
        }

        for (const page of jsPsych.data.get().filter({ task: 'control_recall' }).values()) {
            addRow({
                row_type: 'control_recall',
                story_name: page.name,
                story_order: storyOrder[page.name],
                story_version: page.story_version,
                omitted_feature: page.recall.attribute,
                recall_had_guess: page.recall.guess,
                recall_answer: page.recall.answer,
                recall_mattered: page.recall.mattered,
            });
        }

        return [COLUMNS.join(','), ...rows].join('\n');
    }

    function downloadPage(jsPsych, config) {
        const participantId = jsPsych.data.getURLVariable('PROLIFIC_PID') ||
            jsPsych.data.getURLVariable('id') || jsPsych.randomization.randomID(8);

        function download() {
            const blob = new Blob([buildCsv(jsPsych, config, participantId)], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'reasonable-person_' + config.measure + '_' + participantId + '.csv';
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        }

        return {
            type: jsPsychHtmlButtonResponse,
            stimulus: '<div style="max-width: 600px; margin: auto;">' +
                '<h2>Thank you for participating!</h2>' +
                '<p>Please download your responses as a .csv file using the button below. ' +
                'You can download it again if needed.</p>' +
                '<button type="button" id="download-data" class="jspsych-btn">Download my data (.csv)</button>' +
                '</div>',
            choices: [],
            on_load: () => {
                jsPsych.setProgressBar(1);
                document.getElementById('download-data').addEventListener('click', download);
            },
        };
    }

    return {
        omittedFeature, controlStories, endorsePhrase,
        progressTracker, recallTimeline, downloadPage, buildCsv,
    };
})();
