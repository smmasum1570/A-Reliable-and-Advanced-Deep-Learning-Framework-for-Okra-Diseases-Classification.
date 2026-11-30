window.TRIFUSE_KB = {
  "diseases": {
    "Fruit_Rot": {
      "display_name": "Fruit Rot",
      "scientific_agent": "Choanephora cucurbitarum / Phytophthora spp.",
      "category": "Fungal Pathogen",
      "severity": "High Risk",
      "severity_level": "high",
      "organ": "Pod and Fruit Surface",
      "summary": "Wet fungal decay affecting okra pods, often originating at the blossom end during warm and humid field conditions.",
      "symptoms": [
        "Water soaked dark brown or black lesions on developing okra pods",
        "Fuzzy white to grayish mold growth visible on affected fruit tissue",
        "Rapid softening, tissue collapse, and premature pod drop in humid weather"
      ],
      "management": [
        "Harvest mature pods promptly and remove infected fruits from the field immediately",
        "Improve plant spacing and canopy airflow to reduce prolonged surface moisture",
        "Apply recommended protective copper or azoxystrobin fungicides during humid periods",
        "Avoid overhead irrigation late in the afternoon to keep pods dry overnight"
      ],
      "dominant_backbone": "MobileNetV3 Large (41.6%)"
    },
    "Healthy_Leaf": {
      "display_name": "Healthy Leaf",
      "scientific_agent": "No Pathogen Detected",
      "category": "Optimal Canopy Status",
      "severity": "Healthy",
      "severity_level": "healthy",
      "organ": "Foliage",
      "summary": "Uniform green chlorophyll coloration with intact lamina structure and no visible fungal, viral, or pest injury.",
      "symptoms": [
        "Vibrant green leaf blade with smooth vascular venation",
        "No necrotic spots, chlorotic mosaic mottling, or margin curling",
        "Intact leaf perimeter free from chewing perforations or fungal coatings"
      ],
      "management": [
        "Maintain balanced NPK fertilization and consistent drip or furrow moisture",
        "Continue weekly visual scouting on upper and lower leaf surfaces",
        "Keep field borders free from alternate weed hosts for sap sucking vectors",
        "Record periodic imagery to establish a baseline for seasonal crop monitoring"
      ],
      "dominant_backbone": "DenseNet121 (47.3%)"
    },
    "Insects_Eaten_Leaf": {
      "display_name": "Insects Eaten Leaf",
      "scientific_agent": "Flea Beetles, Leaf Folders, and Pod Borers",
      "category": "Chewing Pest Damage",
      "severity": "Moderate Risk",
      "severity_level": "moderate",
      "organ": "Foliage",
      "summary": "Mechanical defoliation caused by chewing insects feeding on leaf lamina, reducing photosynthetic capacity.",
      "symptoms": [
        "Irregular shot holes, ragged leaf margins, and skeletonized tissue patches",
        "Localized necrotic rings around feeding punctures on mature leaves",
        "Presence of larval frass or adult beetles on the underside of foliage"
      ],
      "management": [
        "Inspect leaf undersides early in the morning and handpick visible larvae",
        "Install pheromone traps and yellow sticky cards to track pest pressure",
        "Spray neem oil or Bacillus thuringiensis formulations at threshold levels",
        "Preserve beneficial predatory insects by avoiding broad spectrum sprays"
      ],
      "dominant_backbone": "MobileNetV3 Large (53.3%)"
    },
    "Leaf_Curl": {
      "display_name": "Leaf Curl",
      "scientific_agent": "Okra Enation Leaf Curl Virus (Begomovirus)",
      "category": "Viral Complex",
      "severity": "High Risk",
      "severity_level": "high",
      "organ": "Foliage and Shoots",
      "summary": "Severe upward or downward cupping, twisting, and thickening of okra leaves transmitted primarily by whiteflies.",
      "symptoms": [
        "Pronounced upward curling and crinkling along leaf margins",
        "Thickened brittle veins with small outgrowths on the lower leaf surface",
        "Stunted stem elongation and reduced flowering on infected plants"
      ],
      "management": [
        "Rogue and destroy severely symptomatic plants early to limit inoculum spread",
        "Control whitefly vector populations using yellow sticky traps and neem extracts",
        "Adopt certified tolerant okra varieties and maintain strict field sanitation",
        "Use reflective mulch or insect proof netting during early seedling stages"
      ],
      "dominant_backbone": "DenseNet121 (44.1%)"
    },
    "Leaf_Spot": {
      "display_name": "Leaf Spot",
      "scientific_agent": "Cercospora abelmoschi / Alternaria spp.",
      "category": "Fungal Foliar Disease",
      "severity": "Moderate Risk",
      "severity_level": "moderate",
      "organ": "Foliage",
      "summary": "Discrete necrotic fungal lesions across leaf surfaces that coalesce under warm moisture and accelerate defoliation.",
      "symptoms": [
        "Circular to angular tan, brown, or dark gray spots with distinct halos",
        "Sooty olive to dark fungal sporulation on the lower leaf surface",
        "Progressive yellowing around lesions leading to premature leaf drop"
      ],
      "management": [
        "Remove heavily spotted lower leaves and clear crop debris after harvest",
        "Rotate okra with non host crops to interrupt soilborne fungal survival",
        "Apply targeted mancozeb or chlorothalonil sprays following label intervals",
        "Schedule morning irrigation so foliage dries rapidly under sunlight"
      ],
      "dominant_backbone": "MobileNetV3 Large (56.8%)"
    },
    "Yellow_Vein_Mosaic_Virus": {
      "display_name": "Yellow Vein Mosaic Virus",
      "scientific_agent": "Bhendi Yellow Vein Mosaic Virus (Begomovirus)",
      "category": "Viral Systemic Disease",
      "severity": "High Risk",
      "severity_level": "high",
      "organ": "Whole Canopy",
      "summary": "Systemic viral infection marked by striking yellow network clearing across leaf veins, severely lowering yield quality.",
      "symptoms": [
        "Bright yellow chlorotic network tracing primary and secondary leaf veins",
        "Green interveinal islands gradually turning pale yellow as infection advances",
        "Malformed, pale, and tough pods with reduced marketable weight"
      ],
      "management": [
        "Uproot infected plants immediately upon first symptom detection",
        "Suppress Bemisia tabaci whitefly vectors using integrated pest management",
        "Cultivate YVMV resistant hybrids suited to local agroclimatic conditions",
        "Eliminate surrounding malvaceous weeds that serve as viral reservoirs"
      ],
      "dominant_backbone": "ShuffleNetV2 (56.3%)"
    }
  },
  "benchmarks": [
    {
      "model": "TriFuse OkraNet",
      "is_proposed": true,
      "test_accuracy": 92.83,
      "test_precision": 93.56,
      "test_recall": 91.95,
      "test_f1": 92.65,
      "val_accuracy": 92.35,
      "val_f1": 91.52,
      "params_m": 15.74,
      "trainable_note": "327,900 trainable fusion params (2.1%)"
    },
    {
      "model": "MobileNetV3 Large",
      "is_proposed": false,
      "test_accuracy": 92.21,
      "test_precision": 92.92,
      "test_recall": 90.79,
      "test_f1": 91.42,
      "val_accuracy": 91.31,
      "val_f1": 91.01,
      "params_m": 4.23,
      "trainable_note": "Base backbone branch A"
    },
    {
      "model": "DenseNet121",
      "is_proposed": false,
      "test_accuracy": 91.9,
      "test_precision": 91.59,
      "test_recall": 91.02,
      "test_f1": 91.28,
      "val_accuracy": 91.2,
      "val_f1": 90.64,
      "params_m": 7.56,
      "trainable_note": "Base backbone branch B"
    },
    {
      "model": "ShuffleNetV2",
      "is_proposed": false,
      "test_accuracy": 90.97,
      "test_precision": 90.34,
      "test_recall": 90.33,
      "test_f1": 90.29,
      "val_accuracy": 91.53,
      "val_f1": 91.21,
      "params_m": 5.74,
      "trainable_note": "Base backbone branch C"
    },
    {
      "model": "ResNet50",
      "is_proposed": false,
      "test_accuracy": 90.34,
      "test_precision": 92.37,
      "test_recall": 88.73,
      "test_f1": 89.79,
      "val_accuracy": 91.36,
      "val_f1": 91.0,
      "params_m": 24.64,
      "trainable_note": "Benchmark baseline"
    },
    {
      "model": "ConvNeXt Tiny",
      "is_proposed": false,
      "test_accuracy": 90.03,
      "test_precision": 91.12,
      "test_recall": 88.58,
      "test_f1": 89.55,
      "val_accuracy": 90.87,
      "val_f1": 90.9,
      "params_m": 28.22,
      "trainable_note": "Benchmark baseline"
    },
    {
      "model": "InceptionV3",
      "is_proposed": false,
      "test_accuracy": 88.16,
      "test_precision": 88.91,
      "test_recall": 88.17,
      "test_f1": 88.35,
      "val_accuracy": 89.33,
      "val_f1": 88.85,
      "params_m": 22.86,
      "trainable_note": "Benchmark baseline"
    }
  ],
  "gate_matrix": [
    {
      "class_key": "Fruit_Rot",
      "class_name": "Fruit Rot",
      "mobilenet": 41.55,
      "densenet": 27.83,
      "shufflenet": 30.62
    },
    {
      "class_key": "Healthy_Leaf",
      "class_name": "Healthy Leaf",
      "mobilenet": 35.35,
      "densenet": 47.27,
      "shufflenet": 17.38
    },
    {
      "class_key": "Insects_Eaten_Leaf",
      "class_name": "Insects Eaten Leaf",
      "mobilenet": 53.3,
      "densenet": 13.1,
      "shufflenet": 33.6
    },
    {
      "class_key": "Leaf_Curl",
      "class_name": "Leaf Curl",
      "mobilenet": 30.94,
      "densenet": 44.1,
      "shufflenet": 24.96
    },
    {
      "class_key": "Leaf_Spot",
      "class_name": "Leaf Spot",
      "mobilenet": 56.78,
      "densenet": 16.38,
      "shufflenet": 26.84
    },
    {
      "class_key": "Yellow_Vein_Mosaic_Virus",
      "class_name": "Yellow Vein Mosaic Virus",
      "mobilenet": 31.43,
      "densenet": 12.25,
      "shufflenet": 56.32
    }
  ],
  "fold_summary": [
    {
      "fold": "Fold 1",
      "val_accuracy": 92.58,
      "val_f1": 91.79,
      "val_loss": 0.2349
    },
    {
      "fold": "Fold 2",
      "val_accuracy": 92.86,
      "val_f1": 92.61,
      "val_loss": 0.2738
    },
    {
      "fold": "Fold 3",
      "val_accuracy": 92.29,
      "val_f1": 91.01,
      "val_loss": 0.3186
    },
    {
      "fold": "Fold 4",
      "val_accuracy": 90.63,
      "val_f1": 90.2,
      "val_loss": 0.3808
    },
    {
      "fold": "Fold 5",
      "val_accuracy": 93.41,
      "val_f1": 91.97,
      "val_loss": 0.2554
    }
  ]
};
