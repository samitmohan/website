/**
 * One place project data lives. /about shows stackgrad; /samit.md and /profile.json list every entry.
 *
 * Write-ups are in Samit's voice and come from each repo's README and code.
 * Every entry in `numbers` must be traceable to the repo (README, results
 * file, or a count of the code); never estimate one.
 */
export type Project = {
  slug: string;
  name: string;
  stack: string;
  blurb: string;
  repoUrl: string;
  docsUrl?: string;
  pypiUrl?: string;
  /** A hand-authored animated SVG in public/projects/, named without the
   *  directory or the extension. Cards without one show the name set large. */
  figure?: `projects/${string}`;
  /** Post slugs that write about the project. */
  posts?: string[];
  /** The one line shown when the card opens: the problem, then what I did. */
  what: string;
  /** Measured results and sizes, each one from the repo. */
  numbers?: string[];
  /** The one number shown on the card face. It must be the start of a `numbers` entry; the build fails otherwise. */
  headline?: string;
};

export const PROJECTS: Project[] = [
  {
    slug: "minitorch",
    name: "stackgrad",
    stack: "NumPy · MLX · CuPy · Metal · Triton",
    blurb: "My own deep learning framework, grown into a stack that serves Qwen3 with retrieval and a tool-using agent.",
    repoUrl: "https://github.com/samitmohan/stackgrad",
    docsUrl: "https://samitmohan.github.io/stackgrad/",
    pypiUrl: "https://pypi.org/project/stackgrad/",
    figure: "projects/minitorch",
    headline: "Loss within 1.8e-15 of PyTorch's at step 1",
    posts: ["minitorch", "torch"],
    what: "Wrote a deep learning framework to learn what PyTorch does underneath, then trained, served and fine-tuned language models on it.",
    numbers: [
      "2,977 lines for the framework, 7,278 for the whole repository",
      "Loss within 1.8e-15 of PyTorch's at step 1, same model, weights and batches, float64",
      "22.7M-parameter model on TinyStories: validation loss 1.399 in 71 minutes on one RTX 3090, 23.9% MFU",
      "Qwen3-0.6B logits within 5.1e-5 of Hugging Face's",
      "8 chats at once: 128.4 tokens/s in total on an M4, 6.0x one forward pass per chat",
    ],
  },
  {
    slug: "tennis-analysis",
    name: "tennis-analysis",
    stack: "PyTorch · OpenCV",
    blurb: "Tracking the ball, players and court through broadcast tennis, scored on matches it never saw.",
    repoUrl: "https://github.com/samitmohan/tennis-analysis",
    figure: "projects/tennis-analysis",
    headline: "Ball detection F1 from 0.46 to 0.91 on two unseen matches",
    what: "Took a YouTube tennis tracker, measured it against labelled matches, and rebuilt the parts the numbers showed were broken.",
    numbers: [
      "Ball detection F1 from 0.46 to 0.91 on two unseen matches, recall from 0.32 to 0.98",
      "Court keypoint accuracy from 0.83 to 0.99; the published reference model reaches 0.96",
      "Peak RAM from 4.3 to 2.1 GiB; a 36-second clip with four cuts crashed the old pipeline and runs here",
      "68 tests",
    ],
  },
  {
    slug: "resnet",
    name: "ResNet",
    stack: "PyTorch",
    blurb: "The ResNet paper's CIFAR-10 experiments, reproduced: deeper plain networks get worse, residual ones get better.",
    repoUrl: "https://github.com/samitmohan/deep-residual-learning-pytorch",
    figure: "projects/resnet",
    headline: "ResNet-20: 8.64% test error, against 8.75% in the paper",
    posts: ["attention-residuals"],
    what: "Reproduced the ResNet paper's CIFAR-10 experiments: plain networks get worse with depth, residual ones get better.",
    numbers: [
      "ResNet-20: 8.64% test error, against 8.75% in the paper",
      "ResNet-56: 7.47% test error, against 6.97% in the paper",
      "Plain networks get worse with depth: 9.26% error at 20 layers, 13.58% at 56",
    ],
  },
  {
    slug: "yolov1",
    name: "YOLOv1",
    stack: "PyTorch",
    blurb: "The first YOLO paper, implemented in PyTorch and trained on Pascal VOC.",
    repoUrl: "https://github.com/samitmohan/YOLOv1",
    figure: "projects/yolov1",
    posts: ["yolo"],
    what: "Built the 2016 YOLO paper in PyTorch: one pass through the network finds every object in the image.",
    numbers: ["7x7 grid, 2 boxes per cell, 20 classes", "448x448 input, 135 epochs at batch 64"],
  },
];
