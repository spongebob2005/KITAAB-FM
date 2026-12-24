/** Sample chapters, written for Kitaab FM. The story retells a public-domain Panchatantra tale. */
export const SAMPLES = [
  {
    id: "normalization",
    title: "Database normalization",
    about: "DBMS class notes",
    text: `## Why normalize?

Normalization is the process of organising the columns and tables of a relational database so that each fact is stored in exactly one place. It is a design technique. It does not make a badly written query faster, and it does not add new data. What it does is remove redundancy, which is the storing of the same fact more than once.

Consider a single table that records which student takes which course: StudentCourse(RollNo, StudentName, HostelName, WardenPhone, CourseCode, CourseName, Grade). If a student takes six courses, the student's name, hostel and warden's phone number are repeated in six rows. This wastes space, but wasted space is the smaller problem. The larger problem is that repeated facts can disagree with each other.

## The three anomalies

An update anomaly occurs when a fact stored in many rows has to be changed in all of them. If the warden's phone number changes and only five of the six rows are updated, the database now holds two different phone numbers for the same warden, and nothing in the table says which one is right.

An insertion anomaly occurs when one fact cannot be stored without another. In the table above, a new course cannot be recorded until at least one student enrols in it, because RollNo is part of the key and cannot be empty.

A deletion anomaly occurs when removing one fact accidentally removes another. If the only student enrolled in a course drops it and the row is deleted, the database also forgets the course's name.

## Functional dependency

Normalization is built on functional dependencies. We say that X determines Y, written X -> Y, when any two rows that agree on X must also agree on Y. RollNo -> StudentName holds, because one roll number belongs to one student. StudentName -> RollNo does not hold, because two students may share a name.

A candidate key is a minimal set of columns that determines every other column. In StudentCourse, neither RollNo nor CourseCode alone is enough to find a grade, but the pair (RollNo, CourseCode) is. That pair is the key, and because it has more than one column it is called a composite key.

## First normal form

A table is in first normal form (1NF) when every cell holds a single, indivisible value and there are no repeating groups. A cell that holds "9811100001, 9811100002" as a list of phone numbers breaks this rule. The fix is to move phone numbers to their own table, with one row for each number.

## Second normal form

A table is in second normal form (2NF) when it is in 1NF and no non-key column depends on only part of a composite key. In StudentCourse, StudentName depends on RollNo alone and CourseName depends on CourseCode alone. These are partial dependencies. The fix is to split the table into Student(RollNo, StudentName, HostelName, WardenPhone), Course(CourseCode, CourseName) and Enrolment(RollNo, CourseCode, Grade). A table whose key is a single column is automatically in 2NF once it is in 1NF, since there is no part of the key to depend on.

## Third normal form

A table is in third normal form (3NF) when it is in 2NF and no non-key column depends on another non-key column. In the new Student table, RollNo determines HostelName, and HostelName determines WardenPhone. WardenPhone therefore depends on the key only through HostelName, which is called a transitive dependency. The fix is to create Hostel(HostelName, WardenPhone) and keep only HostelName in the Student table. Now a change to the warden's number is made in exactly one row.

A useful way to remember the three forms is that every non-key column must depend on the key, the whole key, and nothing but the key.

## When to stop

Each split adds a join when the data is read back together. Most transactional systems, such as banking or admissions, are designed to 3NF because correctness matters more than saving a join. Reporting systems that are read far more often than they are written are sometimes denormalized on purpose: a designer repeats some data to avoid expensive joins, and accepts the work of keeping the copies in step. Denormalization is a decision made after normalizing, not an excuse for skipping it.`,
  },
  {
    id: "habits",
    title: "Why small habits win",
    about: "A non-fiction chapter",
    text: `## The arithmetic of small steps

Imagine two readers. The first promises to read fifty pages every Sunday. The second reads four pages every night before sleeping. By the end of a year the second reader has covered about 1,460 pages, or roughly five books. The first reader could have covered 2,600 pages, but only if no Sunday was lost to a wedding, a fever, a cricket final or plain tiredness. Large plans look better on paper because paper has no bad days.

The advantage of a small habit is not that small steps are powerful. It is that small steps are repeated. A task that takes five minutes survives a busy day, and a task that survives busy days slowly becomes part of how a person sees themselves. Somebody who reads four pages a night for three months stops saying "I am trying to read more" and starts saying "I read at night."

## Cue, action, reward

A habit has three parts. The cue is the signal that starts it: a time, a place or something you have just done. The action is the behaviour itself. The reward is whatever makes the brain willing to do it again. When people fail to build a habit, they usually blame the action and call themselves lazy. More often the cue was missing. "I will read more" has no cue at all. "After I switch off the kitchen light, I will read four pages" has one that arrives every evening without being remembered.

Attaching a new action to something you already do is the most reliable cue there is, because the old habit does the remembering. Tea is already made every morning. A page can be read while the water boils.

## Friction decides more than motivation

Motivation rises and falls. Friction, the number of small obstacles between you and the action, stays where you left it. A book on the pillow gets opened; the same book on a high shelf does not. A phone charging in the next room is checked less than a phone under the pillow, and the owner has not become more disciplined overnight. The room has changed, not the person.

So the practical question is not "how do I want this more?" but "how do I make this one step easier?" For a habit you wish to break, turn the question around and add a step. Log out of the app. Keep the sweets in a tin at the back of the cupboard. Each added step gives you a moment in which to choose.

## Missing once

Everyone misses a day. What separates people who keep a habit from people who lose it is what happens on the day after. One missed day changes almost nothing. Two missed days begin a new pattern, the pattern of not doing it. A useful rule is never to miss twice, and to have a tiny version of the habit ready for bad days: one page in place of four, a walk to the gate in place of a walk around the park. The tiny version is not there for progress. It is there to keep the cue connected to the action, so that tomorrow the habit is still alive.

## Measuring without punishing

A simple record, such as a cross on a calendar for every day done, helps in two ways. It makes slow progress visible at a time when results are not, and it gives a small reward on the spot. But a record can turn into a judge. When keeping the chain unbroken becomes more important than the reading, people begin to skim four pages just to earn the cross. The record should serve the habit. If it starts to replace it, put the calendar away for a week and see whether the book still gets opened.`,
  },
  {
    id: "blue-jackal",
    title: "The blue jackal",
    about: "A Panchatantra story",
    text: `## A hungry night

There once lived a jackal named Chandarava at the edge of a forest. One evening, when he had found nothing to eat for two days, hunger pushed him past his fear and he crept into the nearby town. The town dogs caught his smell at once. They came at him from every lane, barking and snapping, and the jackal ran for his life without looking where he was going.

He leapt over a low wall and landed in the yard of a dyer. There stood a great vat of indigo, ready for the next day's cloth, and the jackal fell straight into it. He kept his head low and held still until the barking moved away. When at last he climbed out, he was blue from his ears to the tip of his tail.

## The stranger in the forest

At dawn he returned to the forest. The animals had never seen a creature of that colour. The lion stepped back. The tiger, the leopard and the wolf turned to run, for, as they told one another, it is foolish to stand near something whose strength and habits you do not know.

The jackal saw their fear, and in a moment he understood what it was worth. "Why do you run?" he called. "Do not be afraid. Indra himself has made me and sent me here, because the animals of this forest have no king. I am Kakudruma, and I have come to rule and protect you."

The animals believed him. They bowed and asked for his orders. He made the lion his minister, gave the tiger charge of his bedchamber and put the leopard in charge of the betel box. The elephant became his doorkeeper. Every day the lion and the tiger hunted and laid the meat before him, and he shared it out among them all, as a king should.

## The one thing he sent away

There was one group to whom he gave no post at all. He had every jackal driven out of the forest. He would not speak to them, and he told no one the reason. The reason was simple. Any jackal who came close enough would have known him.

So the blue king lived in comfort, eating what others had hunted, surrounded by animals who would have eaten him on any other day.

## The howl

One evening, while he sat among his court, a pack of jackals began to howl far away beyond the hills. He had not heard that sound for many months. His hair stood on end and his eyes filled with tears of joy. Before he could think, he was on his feet with his head thrown back, howling in answer at the top of his voice.

The lion and the tiger looked at each other. For a moment they hung their heads in shame. Then one of them said, "We have been carrying meat to a jackal." The blue king heard them and tried to run, but he did not get far.

## What the story says

The old tellers end with a warning: one who abandons his own people and takes up with strangers will meet the end that Kakudruma met. But the story holds a second lesson. The dye never washed off, and no enemy exposed him. He was undone by his own voice. A borrowed appearance can win a throne for a season, but it has to be guarded at every moment, and nature needs only one unguarded moment to speak.`,
  },
] as const;
